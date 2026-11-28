# Client queries

This page is how an open screen notices that its data is old, and how a write refuses that data. It follows [the application runtime](application-runtime.md) and does not replace [ADR 0005](../decisions/0005-async-drafts-and-one-sql-script.md). Words stay in [the glossary](../glossary.md). Outdated stays the proposal state it already is. This design does not add a second status called stale.

The choice adds [TanStack Query](https://tanstack.com/query) on the client. [ADR 0004](../decisions/0004-client-queries-by-use-case.md) binds the screens to it.

## Context

Admin screens are server-rendered. A write is a server action, then a redirect. While the tab stays open, the rendered rows do not move until the next navigation. Two of those writes already refuse an old article version: saving an article, and accepting a proposal. Both return `conflict` when `current_version_id` is no longer the version the screen sent. Gap status, learning, and a product-change retry do not send the value the screen showed, so a second tab can overwrite them.

```mermaid
sequenceDiagram
  participant Screen
  participant Query as Query for one use case
  participant Action as Server action
  participant Store as ArticleStore
  Screen->>Query: Read, with this use case's stale time
  Query-->>Screen: Rows and the revision they were read at
  Screen->>Query: Action, if the cached read is past its stale time
  Query->>Action: Refetch. Send the revision still on screen
  alt The stored revision is the one the screen showed
    Action->>Store: Write
    Store-->>Screen: ok
  else The stored revision moved, or the refetch already moved
    Action-->>Screen: conflict
    Query->>Query: Drop that use case's cache
  end
```

## Containers

No new process and no new database. Customer mode and admin mode stay two processes of the same Next.js application, sharing one SQLite file. Each process has its own browser cache. The browser never opens SQLite and never calls the model.

```mermaid
C4Component
title Client cache inside one Next.js process
Container_Boundary(web, "Next.js process") {
  Component(screen, "Screen", "React client", "One query per use case")
  Component(query, "Query client", "TanStack Query", "Stale time, refetch, invalidate")
  Component(action, "Server action", "Next.js", "Sends the revision the screen showed")
  Component(store, "ArticleStore", "Port", "Compares that revision, then writes")
}
Rel(screen, query, "Reads and invalidates")
Rel(query, action, "Calls")
Rel(action, store, "Calls")
```

A server component may pass the first read into the query as `initialData`, so the first paint stays the server render this application already does. After that, the query owns when that use case is read again. A query function is a server function in `src/lib/reads.ts`. It is not a new HTTP route, and it does not open SQLite. Business flows do not import the query client.

## Use cases

Each use case is one query key and one stale time. The time only decides when to read again. It is not a conflict.

| Use case | What the screen sends with a write | Stale time |
| --- | --- | --- |
| Article library and the open article | The article's current version id | 10 seconds |
| Review list and the open proposal | The proposal's base version id, and whether a decision already exists | 10 seconds |
| Gaps | The gap id and the status the row showed | 30 seconds |
| Learning | One revision for the whole table, incremented on each save | 30 seconds |
| Product changes | The change id and the draft status the row showed | 30 seconds |
| Customer categories and top articles | Nothing. Those reads are not written back | 60 seconds |

The ask itself is not a cached query. A question is sent once, to the route that already answers it. A cached answer is not replayed.

A write from a query that is past its stale time refetches that use case first. If the refetch still has the revision on screen, the action is sent. If the refetch has a different revision, the action is not sent and the screen shows the conflict it already shows for an article. Time passing, with the same revision, is not a conflict.

The server compares the revision in the same write as the change. A mismatch returns `conflict` and writes nothing. That is the same result `ArticleStore` already returns when an article version moved. Gap status conflicts when the stored status is not the status the screen showed. Learning conflicts when the stored revision is not the revision the screen showed. A product-change retry conflicts when the row is no longer failed. Accepting a proposal and saving an article keep the check they have.

The screen does not call a status stale. After `conflict`, that use case's query is dropped and read again. The notice stays the one the screen already uses for `conflict`.

## Undo

Reverting the commit that adds TanStack Query removes the package, the provider, and the query calls. Server actions go back to redirecting after a write. The SQLite file is not migrated by that revert.

Learning is the one new column: an integer revision on the existing learning note, starting at 0. Older code does not read it. Deleting the ignored database file drops it. After review decisions exist only in that file, deleting the file cannot be undone, which is already true of the file. Reverting the code does not restore a revision that was incremented.
