# Knowledge Brain

Behavior is in [the spec](../specs/knowledge-brain.md). Words are in [the glossary](../glossary.md). This page is the shape: how a request moves, how the parts fit, and the trade-offs. Each component has its own design. This page does not repeat those designs.

## How to read this

Start with the picture and the two data flows. Use the API as the contract. Open a component design when you need the steps inside that box. The trade-offs are collected at the end so a choice can be found without rereading the components.

## System

```mermaid
flowchart TD
  poller[ChangelogPoller] --> intake[ChangeIntake]
  manual[ManualChange] --> intake
  intake --> propose[ProposalGraph]
  store[(ArticleStore)] --> propose
  feedback[(ReviewDecisions)] --> propose
  propose --> queue[ReviewQueue]
  queue --> publish[Publish]
  publish --> store
  queue --> feedback
  question[SupportQuestion] --> answer[AnswerGraph]
  store --> answer
  answer --> result[CitedAnswer_or_Gap]
```

The same Next.js application runs as two processes. Customer mode only answers questions. Admin mode manages the knowledge base and is the only process that polls. Both open the same SQLite file. The model is an HTTP API selected in configuration. Two graphs do the model work, in a fixed order. Review is a write in the store, not a step the model resumes.

The answer graph reads approved sections, drafts from those sections, and code accepts or discards the draft. The proposal graph reads one product change, chooses a new article, an update, or a delete or archive, and saves proposals. Accept, edit and accept, and reject are rows. A resumed model call could apply a change twice or overwrite a newer article version.

Accepting a proposal writes the new article version, that article’s sections, and the review decision in one transaction. The SQLite adapter owns that write. A route does not import Drizzle or a provider SDK. A node does not import LangGraph. The nodes are ordinary functions.

Further complexity is named under trade-offs and is not designed on this page: hybrid search, company sign-in, Postgres, a production image, a trace collector.

## Data flow

Answering:

1. A support question arrives.
2. Sections of the latest approved versions are retrieved.
3. If none are retrieved, a knowledge gap is stored and the flow stops. The generator is not called.
4. A draft is written from those sections only.
5. A second model call lists each claim and the quote that supports it.
6. Code checks that every quote is in a retrieved section and every article id was retrieved.
7. The accepted answer, or a knowledge gap, is returned. Status events are sent during the wait. The answer text is sent only at this step.

Proposing and reviewing:

1. The poller or a free-text entry inserts one product change.
2. The row is claimed, then the proposal graph runs.
3. Sections find the affected articles. An update is then drafted from the full current article, plus past review decisions.
4. Proposals are saved against the article version they were based on, and the graph stops.
5. Enablement accepts, edits and accepts, or rejects.
6. Accept publishes a new article version, and the review decision, only when that base version is still current. Otherwise nothing is written. The new version is the one later answers use.

## Modes

Customer mode and Admin mode are two processes started by one command, on two ports. Customer is support. Admin is enablement. The customer process mounts the ask route only. The admin process mounts the article, proposal, and manual-change routes, and it runs the poller. Neither process has a mode switch. A request to publish does not exist on the customer port. There is still no account: anyone who can open the admin port can review. A later sign-in, on an internal address, would be what limits who can publish.

## API

REST. Writes do not take a user id. There is no account. The mode is which process is listening, not a field in the request.

- `POST /questions` streams status, then a cited answer or a knowledge gap.
- `GET /articles`, `GET /articles/:id`, `PUT /articles/:id` with the article version the editor had open.
- `GET /articles/:id/versions`
- `POST /changes` stores a manual product change and returns before proposals exist. The poller is not a route.
- `GET /proposals`, `POST /proposals/:id/accept`, `POST /proposals/:id/reject`
- `GET /gaps`

`PUT` and accept send the article version they were based on. The server rejects the write when that version is no longer current.

The component designs say how each route behaves. They do not list this contract again.

## High-level design

| Piece | Role |
| --- | --- |
| Article store | Latest approved version, older versions, and sections. [Design](article-store.md) |
| Answers | Grounded answer or knowledge gap. [Design](answers.md) |
| Change intake | One product change, from the poll or from free text. [Design](change-intake.md) |
| Proposals | The proposal graph and the saved drafts. [Design](proposals.md) |
| Review | Diff, accept, edit and accept, reject, outdated. [Design](review.md) |
| Learning | How often each change type and proposal kind was kept or rejected. [Design](learning.md) |
| Evaluation | Fifteen labeled support questions. [Design](evaluation.md) |

Configuration, security, and traces cut across the pieces. Configuration is read at startup and checked with Zod: model id for answer draft, answer verify, proposal plan, and proposal draft; base URL; key; retrieval limit; poll interval; maximum input size. Changing a model is a configuration change. The answer check has no off switch.

`npm run dev` starts both processes on the host. They share `data/` on the host filesystem, open it in WAL mode, and wait when the other holds the write lock. `npm run dev:dockerized` runs both processes in one container, publishes both ports, and keeps that lock on the container filesystem. The source is mounted, dependencies stay inside the image, and the key comes from an env file. A save reloads. The container is a dev server.

Spans and structured logs record the flow, model id, latency, token counts, outcome, and article ids. They go to the terminal. Full prompts are debug only and off by default. The key is not logged.

## Deep dives

The decided deep dives are the component designs linked above. In particular, answers define how a wrong answer is stopped, proposals define the fixed order, and review defines the version check.

Left unresolved, on purpose, until the loop exists: rollback in the interface, hybrid search, a stronger model via the same configuration, company sign-in, Postgres, object storage for a large binary, a production image, a trace collector, a judge for proposal prose, a thumbs-down that only opens a knowledge gap, fine-tuning, and a demo video.

## Trade-offs and possible improvements

Each item is the choice, what it gives up, why this task is built that way, and the improvement if that limit is gone.

- **Two processes of one Next.js application.** Gives up a managed agent runtime, and gives up a second framework beside Next.js. Customer and admin are two instances on two ports, not two codebases. A runtime such as Bedrock AgentCore would bill per session, add an AWS account, and still not store article versions or a review queue. Improvement: the admin instance listens on an internal address. A Bedrock model would be another adapter in configuration. Articles would still live in the shared database.
- **LangGraph for the two graphs only.** Gives up an open tool-calling agent. The steps have a required order, and a free agent can skip the check or the person. The graph file is the only LangGraph import, because those packages move faster than the rest of the stack. Improvement, if the library gets in the way: keep the node functions and delete the graph. The store and the API stay.
- **Review lives in the database.** Gives up pausing the graph until a person clicks, including a LangGraph interrupt. A resumed generation can apply a change twice or overwrite a newer version. A crashed proposal stays failed, a retry claims that product change, and the save is unique. There is no checkpoint file. Improvement: none for the review action.
- **SQLite text, not a file bucket.** Gives up object storage. A bucket cannot, in one transaction, move the current article version and reject an outdated proposal. The bodies are small Markdown. Both processes use WAL and wait on the write lock. The claim, the model call, and the save are separate writes, so a long proposal does not hold that lock. Improvement: Postgres if several people edit at once. A bucket only if a body becomes a large file, with the article version still in the database.
- **Sections for an answer, the full article for an edit.** Gives up putting every article in the prompt, and gives up drafting an edit from one paragraph. Answers must not wander. An edit must not leave the rest of the article false. Improvement: hybrid keyword and vector search behind `SectionRetriever`, in this same file, once questions are paraphrased across a thousand articles.
- **Code accepts the answer.** Gives up showing tokens as they are generated, and gives up a confidence number as the gate. Models sound sure when they are wrong. A search-only tool still lets the model add a sentence the article never said. Status can stream immediately. The answer waits for the quote check. Improvement: a stronger verify model through configuration if the free model misses supported questions or lets a weak quote through. The check stays in code.
- **A key the reviewer supplies.** Gives up calling a model that exists only inside one person’s editor subscription. Those models are not an endpoint for someone who clones the repository. Default is a Gemini Flash model on the free tier. Groq’s free tier is the failover. Improvement: any stronger model on the same base URL and key.
- **No login.** Gives up knowing who accepted an article. One reviewer runs one laptop, with both ports open. The customer process cannot publish because those routes are not mounted. Anyone who can open the admin port still can. A Google sign-in would add an OAuth project and break the local start. Improvement: the company identity provider on the admin process, support allowed to ask, enablement allowed to publish, the person taken from the session.
- **Repository security, not a compliance program.** Gives up a control program, residency rules, and retention paperwork. The articles are fictional, and that program would not make an answer more true. Improvement: an audit of who approved which article version, next to sign-in, if the text were real customer content.
- **Keyword search first.** Gives up embeddings on the first build. For these short articles, title, category, tags, and full text are the right index. Improvement: the hybrid index above. The store stays.
- **Logs to the terminal.** Gives up a metrics product. A collector would be a second process and an account. The spans are already the shape those tools take. Improvement: export the same spans.
- **A reseedable schema.** Gives up migrations. Boot loads the provided files, and there is no production data to keep. Improvement: migrations when old rows must survive a schema change.
- **Two local run commands.** Gives up a single path. Compose runs both processes in one container so the SQLite lock stays on one filesystem. Two containers bind-mounting `data/` from a Mac do not lock that file reliably. The native SQLite module is built inside the image, so the host’s `node_modules` are not mounted. Improvement: a real deploy would use a production image of this application and Postgres. The host command stays two processes, and the easier one for a live code change.
- **Fifteen labeled questions.** Gives up an eval product, a judge model, and a satisfaction score. The assignment asks for expected outcomes and a script. The learning signal it asks to show is the review decision, not a rating on an answer. Improvement: a judge for proposal prose, and a thumbs-down that only opens a knowledge gap. That control must not publish or retrain.

Left for a later pass, after the loop works: rollback in the interface, labeled checks on proposal actions, a demo video, and fine-tuning.
