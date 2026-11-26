# 2. Local TypeScript process, SQLite, and LangGraph

Date: 2026-11-26

## Status

Proposed

## Context

[Knowledge Brain](../design/knowledge-brain.md) is already designed: one local application, a versioned article store, and two ordered graphs. The repository has no application code yet. Building it would add a runtime, a datastore, and a graph library that later features would have to obey.

The assignment requires a local start, with or without Docker, a key the reviewer supplies, and a publish that does not overwrite a newer article version. The bodies are small Markdown. The model is configured per flow and can be swapped without a new runtime.

## Decision

Knowledge Brain will be one local TypeScript process on Next.js. SQLite, through Drizzle, is the only datastore. LangGraph orders the answer graph and the proposal graph, and only the graph file imports it.

Later features call `ArticleStore`, `SectionRetriever`, and `LanguageModel`. They do not add a second application runtime, a second database, or a second orchestration library unless a later record supersedes this one.

The trade-offs for this choice are in the system design. This record is what makes the choice binding.

## Consequences

A reviewer can run the interface and the API as one process, on the host or in the local Compose dev server. Publish can stay one transaction. A model change is configuration.

Reverting the commit that adds these dependencies removes the code. It does not delete a SQLite file already created under `data/`, because that file is gitignored. Until review decisions exist only in that file, deleting it undoes the local data. After that, deleting the file cannot be undone, and reverting the code does not do it.

Swapping SQLite or LangGraph is a new record, not a local edit inside a feature.
