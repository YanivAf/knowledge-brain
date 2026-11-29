# Knowledge Brain

TaskFlow support asks a question and gets an answer cited from the latest approved help article, or a gap when the articles do not cover it. Enablement reviews a proposed article change before it can affect an answer.

## How to run the app and the evaluation

Copy `.env.example` to `.env` and set `MODEL_KEY`.

```
npm install
npm run dev
```

Customer is [http://127.0.0.1:3000](http://127.0.0.1:3000). Admin is [http://127.0.0.1:3001](http://127.0.0.1:3001). Both processes share `data/knowledge-brain.db`. An empty file loads the 30 articles.

`npm run dev:dockerized` runs both processes in one container and publishes both ports. The Next build stays inside the container, so a database write does not rebuild the server actions.

`npm run eval` prints pass or fail for 15 support questions, then a proposal bonus. It needs the same key. Category widening is off in that script, so a decline in a chosen category is recorded on the first try.

`npm run check` runs the typecheck, the linter, and the tests.

## Architecture overview

One Next.js application, two processes, one SQLite file. Customer mode answers through a server action. Admin mode edits articles, takes product changes, and is the only process that polls the changelog.

```mermaid
flowchart LR
  support[Support] --> customer[Customer process]
  enablement[Enablement] --> admin[Admin process]
  customer --> db[(SQLite)]
  admin --> db
  customer --> model[Model API]
  admin --> model
```

An answer searches heading-bounded sections of the latest approved version, makes one model call, and keeps the draft only when each quote appears in those sections. A proposal is one model call, then saved rows a person reviews. Accepting a proposal writes the new version, its full-text sections, and the review decision in one transaction. Repository classes talk to a SQL executor, so a later Postgres database replaces the driver and the full-text query without rewriting the pages.

## Key decisions and trade-offs

- **Fixed steps, not an agent.** The model does not choose the next step and has no tools. A free agent can skip the quote check or the person.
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
