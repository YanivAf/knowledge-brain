# 5. Async drafts and one SQL script

Date: 2026-11-27

## Status

Accepted

## Context

[Decision 2](0002-local-typescript-process-sqlite-and-langgraph.md) used LangGraph to order two steps that never branch, and Drizzle to describe four of the tables. The answer is one model call followed by a quote check. A proposal is one model call, then a saved row. The schema is one SQL script, because the local database can be reseeded.

## Decision

An answer and a proposal are async functions. Nothing imports LangGraph. SQLite is opened with better-sqlite3. The table list is the SQL script in `src/infra/db/schema.ts`. Full-text search is the only copy of a section. Review stays a page, and a publish stays one transaction.

This record is replaced by a later record when Next.js or SQLite is replaced, a second database is added, or a draft step starts to branch or cycle.

## Consequences

One command still starts two processes on one SQLite file. A crashed proposal is marked failed and can be claimed again. The save cannot insert the same proposal twice. Deleting `data/knowledge-brain.db` reseeds the articles.
