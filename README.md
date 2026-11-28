# Knowledge Brain

TaskFlow support asks a question and gets an answer cited from the latest approved help article, or a gap when the articles do not cover it. Enablement reviews a proposed article change before it can affect an answer.

## Run

Copy `.env.example` to `.env` and set `MODEL_KEY`.

```
npm install
npm run dev
```

Customer is [http://127.0.0.1:3000](http://127.0.0.1:3000). Admin is [http://127.0.0.1:3001](http://127.0.0.1:3001). Both processes share `data/knowledge-brain.db`. An empty file loads the 30 articles. `npm run dev:dockerized` runs both processes in one container. `npm run eval` prints pass or fail for 15 support questions, then a proposal bonus. `npm run check` runs the typecheck, the linter, and the tests.

## Architecture

One Next.js application, two processes. Customer mode answers through a server action on the home page. Admin mode edits articles, takes product changes, and polls the changelog. SQLite stores article versions with category and tags on each version. Full-text search indexes heading-bounded sections and keeps a hit only when that section belongs to the current version. An answer is one model call, then a quote check in code. A signed-in customer can send 20 questions a minute on that path. A proposal is one model call, then a saved row a person reviews. A publish writes the new version, its FTS sections, and the review decision in one transaction. Gemini uses its native API. Any other base URL uses the OpenAI chat API. The key stays in the environment.

Adopt applies one suggestion on the page. Save publishes. The next proposal sees review counts and an optional note. A change that does not describe a real TaskFlow change is stored as no proposal and is not retried. A model failure stays failed and is claimed again.

## Decisions

SQLite and full-text search, not a second database. Sections for answers, the whole article for a proposal. A username on each process, not a company login. No second judge model, and no token streaming. Mantine for the screens. The suggestion diff stays a line comparison. Data work stays plain JavaScript: `Map` and `Set` where lookups repeat, and no lodash on this corpus size.

Left out: rollback of an article version, embeddings, and a company login. Deleting the database file reseeds the articles and drops review history.

## Scale

Retrieval stays full-text search until the 15 questions miss paraphrases. Finding affected articles stays that same capped search, so a product change does not send the library to the model. Cost is one model call per question and one model call per product change, about fifty changes a week. Latency is that one call before the answer is shown. Reviewer workload stays a queue a person accepts. An outdated proposal is refused, and nothing is auto-published.
