# 6. Repositories behind a SQL executor

Date: 2026-11-29

## Status

Accepted

## Context

Customer mode and admin mode are one application today, on one SQLite file. Separate applications that share a database would not use SQLite. Postgres can take that place. The article store already hides SQL from pages and from the answer and proposal functions. The persistence classes still took a better-sqlite3 database, so a second driver would have to be threaded through every repository.

## Decision

Repository classes depend on `SqlExecutor`: prepare, exec, and transaction. Only `src/infra/db/open.ts` opens better-sqlite3 and turns it into that executor. Full-text search stays a query inside the article repository. `ArticleStore` remains the port that pages and business functions call.

This record is replaced when a second database is added, or when the executor stops being the only database API the repositories use.

## Consequences

Moving the shared database to Postgres means a new executor and a replacement for the FTS query. It does not mean rewriting the pages or the draft functions. Transactions stay synchronous while the driver is better-sqlite3. A Postgres executor has to provide that same synchronous transaction, or a later change makes the store async. SQLite remains the local database.
