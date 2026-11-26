# Application runtime

This is the stack a build would add. It follows [the system design](knowledge-brain.md) and does not replace it. The choice is [ADR 0002](../decisions/0002-local-typescript-process-sqlite-and-langgraph.md), and that record is Accepted. Words stay in [the glossary](../glossary.md).

The repository already fixes the behavior and the shape: two processes of one local application, one shared SQLite file, and two graphs. A route does not import Drizzle or a provider SDK. A node does not import LangGraph. There is no application code, so none of these libraries are in the tree yet. This page is the container and component view of adding them, and how that addition is undone.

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

Two processes and one file are the whole local deployment. `npm run dev` starts both on the host, where the file lives on the host filesystem. `npm run dev:dockerized` starts both inside one container and publishes both ports. The source is mounted. The database file is that container’s `data/`. Two containers bind-mounting the file from macOS do not lock it reliably. One container keeps both processes on one filesystem. A different framework beside Next.js would be a second runtime, which this decision refuses.

```mermaid
C4Container
title Containers on the reviewer laptop
Person(support, "Support", "Asks on the customer port")
Person(enablement, "Enablement", "Reviews on the admin port")
Container(customer, "Customer process", "Next.js, customer mode", "Ask route only")
Container(admin, "Admin process", "Next.js, admin mode", "Library, editor, review, and the only poller")
ContainerDb(sqlite, "SQLite file", "data/*.db, gitignored, WAL", "Articles, versions, sections, product changes, proposals, review decisions, gaps")
System_Ext(model, "Model API", "HTTPS", "Selected by base URL, key, and model id")
Rel(support, customer, "Browser, localhost")
Rel(enablement, admin, "Browser, localhost")
Rel(customer, sqlite, "Reads approved sections, writes gaps")
Rel(admin, sqlite, "Publishes in transactions")
Rel(customer, model, "Server-side only")
Rel(admin, model, "Server-side only")
```

Next.js is the runtime because each process serves its own interface and its own routes. The App Router keeps a route next to the page that calls it. The customer process does not mount publish routes. The admin process is the only poller.

SQLite is the datastore because an acceptance must insert an article version, replace that article’s sections, and write the review decision together, and the bodies are small. Both processes open that one file in WAL mode and wait when the other holds the write lock. The claim, the model call, and the save are separate writes, so a proposal that takes about a minute does not block an answer. Drizzle is the typed SQL inside the store and retriever adapter. The file stays under `data/` and is not committed. Full-text search is FTS5 in the same file. A vector index, if it comes later, stays behind `SectionRetriever` and does not become a second database. A crashed proposal is claimed and retried by the admin process. There is no checkpoint file.

The model API stays outside both processes. The key is read from the environment on the server. The browser never sees it.

## Components

Only the boundary this stack adds. The answer check, the proposal order, and the version compare stay in their own designs.

```mermaid
C4Component
title Inside each Next.js process
Container_Boundary(web, "Next.js process") {
  Component(routes, "Routes", "Next.js", "Parse input, call a use case, stream or return")
  Component(usecases, "Use cases", "TypeScript", "Question, publish, intake")
  Component(graphs, "Graph file", "LangGraph", "The only import of the graph library")
  Component(nodes, "Nodes", "TypeScript functions", "Retrieve, draft, verify, plan, save")
  Component(store, "ArticleStore", "Port", "Versions and publish")
  Component(retriever, "SectionRetriever", "Port", "Bounded section search")
  Component(llm, "LanguageModel", "Port", "Schema-checked generation")
  Component(sqliteAdapter, "SQLite adapter", "Drizzle", "Implements the store and the retriever")
  Component(modelAdapter, "Model adapter", "HTTP", "Implements the language model from config")
}
Rel(routes, usecases, "Calls")
Rel(usecases, graphs, "Runs a graph")
Rel(graphs, nodes, "Orders")
Rel(nodes, store, "Reads and saves")
Rel(nodes, retriever, "Searches")
Rel(nodes, llm, "Drafts and verifies")
Rel(store, sqliteAdapter, "Implemented by")
Rel(retriever, sqliteAdapter, "Implemented by")
Rel(llm, modelAdapter, "Implemented by")
```

A route does not import Drizzle or a provider SDK. A node does not import LangGraph. That split is what makes a later removal of LangGraph a change to the graph file, and a later move off SQLite a change to the adapter.

OpenTelemetry spans and pino logs are created at this boundary: the model adapter and the graph file. They write to the terminal. No collector is added.

## Undo

Reverting the commit that adds Next.js, Drizzle, SQLite, and LangGraph removes those dependencies and the code that calls them. The design record stays.

That revert does not delete a database file the reviewer already has under `data/`. The ignore rule leaves it on disk. Before any review decision matters, deleting that file returns the laptop to the seeded start. After decisions exist only in that file, deleting it cannot be undone, and reverting the code will not restore it.
