# Knowledge Brain

TaskFlow support asks a question and gets an answer cited from the latest approved help article, or a gap when the articles do not cover it. Enablement reviews a proposed article change before it can affect an answer.

## Run

Copy `.env.example` to `.env` and set `MODEL_KEY`. The model id and base URL are in that file.

```
npm install
npm run dev
```

Customer is [http://127.0.0.1:3000](http://127.0.0.1:3000). Admin is [http://127.0.0.1:3001](http://127.0.0.1:3001). Both processes share `data/knowledge-brain.db`. The 30 articles load the first time that file is empty. `npm run dev:dockerized` runs both processes in one container.

```
npm run eval
```

That posts the 15 questions to the customer process and prints pass or fail. `npm run check` runs the typecheck, the linter, and the tests.

## Architecture

One Next.js application, two processes. Customer mode only answers. Admin mode edits articles, takes product changes, and is the only process that polls the changelog. SQLite stores article versions and sections. Full-text search finds sections. LangGraph orders two short graphs: retrieve then draft an answer, and retrieve then draft proposals. Review is a page, not a paused graph. A publish writes the new version, its sections, and the review decision in one transaction. The model is called through one boundary. Gemini uses its native API. Any other base URL uses the OpenAI chat API. The key stays in the environment.

An answer is kept only when each quote is in a retrieved section. A proposal is a new article, an update, or an archive, and it stops once saved. Adopt applies one suggestion on the page. Save is what publishes. The next proposal sees one signal for each change type and proposal kind. The signal starts from how often that kind was kept or rejected. A person can change it. Optional context is sent with those signals and does not replace them. When a change type has both propose and do not propose, the next proposal uses the kind the counts make more probable. A change that does not describe a real TaskFlow change is stored as no proposal and is not retried. A model failure stays failed and can be retried.

## Decisions

SQLite and full-text search, not a second database or a file bucket. Sections for answers, the whole article for a proposal. No login, no second judge model, and no token streaming. Mantine for the screens. The suggestion diff stays a line comparison.

Left out: accounts, a satisfaction score, hybrid embeddings, article rollback, and a migration tool. Deleting the database file reseeds the articles and drops review history.

## Scale

A thousand articles stay in one SQLite file. Search is full-text over sections, capped per question, so an answer does not send the library to the model. Fifty changes a week are fifty proposal drafts. The poller runs one change at a time, and a failed draft is claimed again. Answers and drafts do not share a write lock for the whole model call.
