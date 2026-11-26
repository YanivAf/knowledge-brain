# Application runtime

This is the stack a build would add. It follows [the system design](knowledge-brain.md) and does not replace it. The binding statement is [the proposed decision](../decisions/0002-local-typescript-process-sqlite-and-langgraph.md). Words stay in [the glossary](../glossary.md).

The repository already fixes the behavior and the shape: one local process, SQLite as the article store, two graphs, and three ports. There is no application code, so none of these libraries are in the tree yet. This page is the container and component view of adding them, and how that addition is undone.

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

The process and the file are the whole deployment. Docker Compose runs that same process with the source mounted. It is not a second system.

```mermaid
C4Container
title Containers on the reviewer laptop
Person(reviewer, "Reviewer", "Runs the app locally")
Container(web, "Next.js process", "TypeScript, App Router", "Interface, routes, graphs, and the model call")
ContainerDb(sqlite, "SQLite file", "data/*.db, gitignored", "Articles, versions, sections, product changes, proposals, review decisions, gaps")
System_Ext(model, "Model API", "HTTPS", "Selected by base URL, key, and model id")
Rel(reviewer, web, "Browser, localhost")
Rel(web, sqlite, "Reads and writes through Drizzle, in transactions")
Rel(web, model, "Server-side only")
```

Next.js is the runtime because the system design is one process for the interface and the API. The App Router keeps a route next to the page that calls it. A separate backend would be a second runtime, which this decision refuses.

SQLite is the datastore because publish must insert an article version and replace that article’s sections together, and the bodies are small. Drizzle is the typed SQL in front of that file. The file stays under `data/` and is not committed. Full-text search is FTS5 in the same file. A vector index, if it comes later, stays behind `SectionRetriever` and does not become a second database.

The model API stays outside the process. The key is read from the environment on the server. The browser never sees it.

## Components

Only the boundary this stack adds. The answer check, the proposal order, and the version compare stay in their own designs.

```mermaid
C4Component
title Inside the Next.js process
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
