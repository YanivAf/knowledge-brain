# Application runtime

This is the stack a build would add. It follows [the system design](knowledge-brain.md) and does not replace it. The choice is [ADR 0005](../decisions/0005-async-drafts-and-one-sql-script.md), and that record is Accepted. Words stay in [the glossary](../glossary.md).

The repository already fixes the behavior and the shape: two processes of one local application, one shared SQLite file, and async answer and proposal flows in TypeScript. Pages call the store through server components and server actions. Business code does not import the model vendor’s SDK at the route layer.

## Context

Support asks a question. Enablement reviews a proposal. Both use the same local application. The model is a separate HTTP API. The reviewer brings the key.

```mermaid
C4Context
title Knowledge Brain in its setting
Person(support, "Support", "Asks a question")
Person(enablement, "Enablement", "Reviews proposals")
System(app, "Knowledge Brain", "Answers from the latest approved version and drafts article edits")
System_Ext(model, "Model API", "Structured generation. Gemini by default, Groq as failover")
Rel(support, app, "Asks")
Rel(enablement, app, "Reviews and edits")
Rel(app, model, "Sends sections and drafts, receives schema-checked JSON")
```

## Containers

Two processes and one file are the whole local deployment. `npm run dev` starts both on the host, where the file lives on the host filesystem. `npm run dev:dockerized` starts both inside one container and publishes both ports. The source is mounted. The Next build directories stay on the container filesystem, so a database write does not rebuild the server actions. The database file is that container’s `data/`. Two containers bind-mounting the file from macOS do not lock it reliably. One container keeps both processes on one filesystem.

```mermaid
C4Container
title Containers on the reviewer laptop
Person(support, "Support", "Asks on the customer port")
Person(enablement, "Enablement", "Reviews on the admin port")
Container(customer, "Customer process", "Next.js, customer mode", "Home and chat server action")
Container(admin, "Admin process", "Next.js, admin mode", "Library, editor, review, gaps, learning, changes, and the only poller")
ContainerDb(sqlite, "SQLite file", "data/*.db, gitignored, WAL", "Articles, versions, FTS sections, product changes, proposals, review decisions, gaps")
System_Ext(model, "Model API", "HTTPS", "Selected by base URL, key, and model id")
Rel(support, customer, "Browser, localhost")
Rel(enablement, admin, "Browser, localhost")
Rel(customer, sqlite, "Reads approved sections, writes gaps")
Rel(admin, sqlite, "Publishes in transactions")
Rel(customer, model, "Server-side only")
Rel(admin, model, "Server-side only")
```

Next.js is the runtime because each process serves its own interface. The App Router keeps pages next to the actions they call. Middleware gates paths by process mode. The customer process serves `/` only. The admin process is the only poller.

SQLite is the datastore because an acceptance must insert an article version, replace that article’s FTS sections, and write the review decision together, and the bodies are small. Both processes open that one file in WAL mode through better-sqlite3. The schema script runs when the file is opened, not on each page. Reapplying it on a read takes a write lock, and the other process waits. The schema is one SQL script in `src/infra/db/schema.ts`. Full-text search is FTS5 in the same file. A vector index, if it comes later, stays behind `searchSections` and does not become a second database. A crashed proposal is marked failed and can be claimed again. There is no checkpoint file.

Each aggregate is a repository class under `src/infra/store/sqlite`. Those classes call `SqlExecutor`, not the SQLite driver. `openDatabase` is the only place that constructs better-sqlite3. A later Postgres process would implement the same executor and replace the FTS query inside the article repository. Callers of `ArticleStore` stay as they are. [ADR 0006](../decisions/0006-repositories-behind-a-sql-executor.md).

The model API stays outside both processes. The key is read from the environment on the server. The browser never sees it.

## Components

Only the boundary this stack adds. The answer check, the proposal order, and the version compare stay in their own designs.

```mermaid
C4Component
title Inside each Next.js process
Container_Boundary(web, "Next.js process") {
  Component(pages, "Pages", "Next.js", "Server components and forms")
  Component(actions, "Server actions", "TypeScript", "Ask, save, review, intake")
  Component(flows, "Business flows", "TypeScript", "draftAnswer, draftProposals, publish")
  Component(store, "ArticleStore", "Port", "Versions and publish")
  Component(llm, "LanguageModel", "Port", "One completion per answer or proposal run")
  Component(sqlite, "SQLite adapter", "better-sqlite3", "Store and FTS")
  Component(modelAdapter, "Model adapter", "HTTP", "Implements the language model from config")
}
Rel(pages, actions, "Calls")
Rel(actions, flows, "Runs")
Rel(flows, store, "Reads and saves")
Rel(flows, llm, "Drafts")
Rel(store, sqlite, "Implemented by")
Rel(llm, modelAdapter, "Implemented by")
```

Structured logs are created at the model adapter and the business flows. They write to the terminal. No collector is added.

## Undo

Removing Next.js, better-sqlite3, and the model adapter removes those dependencies and the code that calls them. The Accepted ADR record stays.

That removal does not delete a database file the reviewer already has under `data/`. The ignore rule leaves it on disk. Before any review decision matters, deleting that file returns the laptop to the seeded start. After decisions exist only in that file, deleting it cannot be undone, and reverting the code will not restore it.