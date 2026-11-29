# Knowledge Brain

TaskFlow support asks a question and gets an answer cited from the latest approved help article, or a gap when the articles do not cover it. Enablement reviews a proposed article change before it can affect an answer.

## How to run the app and the evaluation

Copy `.env.example` to `.env` and set `MODEL_KEY`.

```
npm install
npm run dev
```

Customer is [http://127.0.0.1:3000](http://127.0.0.1:3000). Admin is [http://127.0.0.1:3001](http://127.0.0.1:3001). To interact with both modes simultaneously - run one of them in incognito. Both processes share `data/knowledge-brain.db`. If doesn't exist - 30 provided articles are seeded. Dev uses Turbopack, so the first open of a page compiles faster. A link still shows Loading until that page is ready.

`npm run dev:dockerized` runs both processes in one container and publishes both ports. The Next build stays inside the container, so a database write does not rebuild the server actions.

`npm run eval` prints pass or fail for 15 support questions, then a proposal bonus. It needs the same key. Category widening is off in that script, so a decline in a chosen category is recorded on the first try.

`npm run check` runs the typecheck, the linter, and the tests.

## Architecture overview

One Next.js application runs as two processes on two ports. Both share one SQLite file in WAL mode. Customer mode only answers. Admin mode edits articles, reviews proposals, and is the only process that polls the changelog. Pages call fixed business functions; repositories talk to a SQL executor so a later Postgres swap is mostly a driver change.

### System

```mermaid
flowchart TD
  poller[ChangelogPoller] --> intake[ChangeIntake]
  manual[ManualChange] --> intake
  intake --> propose[draftProposals]
  store[(ArticleStore)] --> propose
  feedback[(ReviewDecisions)] --> propose
  propose --> queue[ReviewQueue]
  queue --> publish[Publish]
  publish --> store
  queue --> feedback
  question[SupportQuestion] --> answer[draftAnswer]
  store --> answer
  answer --> result[CitedAnswer_or_Gap]
```

Enablement accepts, edits and accepts, or rejects in the queue. Publish writes the new article version, its full-text sections, and the review decision in one transaction, only when the proposal’s base version is still current.

### draftAnswer

Support asks on the customer chat. The server action runs `draftAnswer` to completion before anything is shown. There is no streaming.

```mermaid
flowchart TD
  ask[Support asks in chat] --> search[Search approved sections]
  search --> found{Sections found?}
  found -->|No| noModel[Ask for detail, offer to widen category, or record a gap]
  found -->|Yes| model[One model call from those sections]
  model --> check[Code checks each quote in retrieved text]
  check -->|Pass| show[Show cited answer]
  check -->|Fail| noModel2[Widen or gap — no unsupported answer shown]
```

If there are no sections, the model is not called. If the draft fails the quote check, the chat does not show that text.

### draftProposals

A product change arrives from the CSV poll or from a manual entry on Product changes. The admin process claims the row, runs `draftProposals` once, and saves proposal rows. Enablement then sees them on Review proposals.

```mermaid
flowchart TD
  in[Poller or manual entry] --> row[Product change stored]
  row --> claim[Claim row]
  claim --> search[Search sections on title and description]
  search --> load[Load full current articles and learning text]
  load --> model[One model call]
  model --> parse[Parse new, update, and archive actions]
  parse --> save[Save proposal rows with base version]
  save --> review[Enablement reviews diffs]
```

A failed run marks the change failed; a later claim can retry the same steps. Learning from past accepts and rejects is text in the proposal prompt, not a second model judge.

## Key decisions and trade-offs

- **Fixed steps, not an agent.** The model does not choose the next step and has no tools. It is called when deterministic signals indicate it is appropriate. The output is also validated deterministically.
- **Code accepts the answer.** There is no confidence score and no second judge model. The chat waits until the quote check finishes.
- **SQLite for this laptop.** One transaction can publish a version, replace its sections, and record the review. Two processes share the file in WAL mode. Separate deployed apps that share a database would use Postgres behind the same executor.
- **Keyword search.** Title, category, tags, and section text are enough for these short articles. Embeddings are not on the first build.
- **Review is a row, not a paused graph.** A crashed proposal is marked failed and can be claimed again. An outdated proposal cannot overwrite a newer article version. Notes on that proposal record the reviewer and leave it outdated.
- **A username on each process.** The same name is refused on the other process. Anyone who can open the port can still choose a new name.
- **Gemini Flash by default, Groq as failover.** The key stays in the environment. Swapping the model id is configuration.

## What was left out, and why

- **Rollback in the interface.** Older versions stay and can be read. Publishing a previous body as the latest version is a later edit, not a built-in rollback.
- **Embeddings and hybrid search.** The 15 evaluation questions are answered from the article text. A vector index is the next step when paraphrases miss.
- **Company sign-in.** A username is enough to show who reviewed a change. It is not an identity provider.
- **Streaming tokens.** The answer is shown only after the quote check. Streaming would show text that might be discarded.
- **A second model that judges proposals.** Learning uses the accept, edit, and reject the person already made.
- **Auto-publish.** A wrong article would answer the next question. The reviewer publishes.
- **Production hosting, Postgres, and object storage.** The assignment runs locally. The bodies are small Markdown. The repository boundary is in place so Postgres is a driver change, not a rewrite.

Areas to improve, in that order: hybrid search when paraphrases fail, a stronger draft model through the same configuration, and Postgres when customer and admin are separate deployed applications.

## Scale

With 1,000 articles and about 50 product changes a week:

- **Retrieval.** Keep full-text search, capped, and add a vector index behind the same `searchSections` call when questions no longer match the wording of the articles. Do not put the library in the prompt.
- **Finding affected articles.** The same capped search, then load only those full articles into the proposal call. Fifty changes a week does not require sending every article to the model.
- **Cost.** One model call per question and one model call per product change. A second judge model would double the proposal cost without a person still having to approve the text.
- **Latency.** The wait is that one call. The quote check is local. Search stays under the budget already set for this corpus until the index has to leave the single SQLite file.
- **Reviewer workload.** The queue stays human. Outdated proposals are not published. Notes do not close them. At this volume a person can still read each diff. Auto-publish stays out until a proposal kind has a long run of accepts and the quote check still applies to later answers.
- **Database.** One SQLite file is the wrong shared store once customer and admin are different applications. Postgres keeps the publish transaction. The repositories already depend on the executor, not on the SQLite driver.
