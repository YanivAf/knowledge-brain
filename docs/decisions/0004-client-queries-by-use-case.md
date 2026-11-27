# 4. Cache each screen's read with TanStack Query

Date: 2026-11-27

## Status

Accepted

## Context

An admin tab stays on the rows it rendered. A later write in another tab does not move those rows until the next navigation. Saving an article and accepting a proposal already return conflict when the article version moved. Gap status, learning, and a product-change retry did not send the value the screen showed, so a second tab could overwrite them.

[Decision 2](0002-local-typescript-process-sqlite-and-langgraph.md) stays. This record does not add a process, a database, or a graph. [Decision 3](0003-use-mantine-for-the-interface.md) stays. TanStack Query only decides when a screen reads again.

## Decision

Use TanStack Query on the client. Each use case has its own query and stale time, recorded in [client queries](../design/client-queries.md). A write from a query past that time refetches first. The action is sent only when the refetch still has the revision on screen. The server compares that revision in the same write and returns conflict, writing nothing, when it moved. Time passing with the same revision is not a conflict. There is no status named stale.

## Consequences

Later screens that write from a cached read use the same query, stale time, and revision check. Replacing TanStack Query replaces this record.

Reverting the commit that adds the package removes the provider and the query calls. The learning note keeps its integer revision column. Older code does not read it. Deleting the ignored database file drops it.
