# 2. Local TypeScript application, SQLite, and LangGraph

Date: 2026-11-26

## Status

Superseded by [decision 5](0005-async-drafts-and-one-sql-script.md)

## Context

One reviewer runs Knowledge Brain on a laptop. Accepting a proposal writes the new article version, that article’s sections, and the review decision together. If any part fails, none of it is written. The proposal graph saves the proposal and stops. A person reviews it afterward. Which model to call is configuration.

These shapes were rejected. A different kind of application, including a managed agent service. A second database, or a file bucket for article bodies. An agent that chooses its own tools. Holding the graph open until a person clicks. Starting this same application a second time, so customer mode and admin mode can run together, is still this application. The essays are in [the system design](../design/knowledge-brain.md).

The repository has no application code yet. Building it adds Next.js, SQLite, and LangGraph.

## Decision

Knowledge Brain is one local TypeScript application, built with Next.js. One command starts two processes, and they share one SQLite file. Customer mode only answers support questions. Admin mode maintains articles, and it is the only process that reads the changelog. SQLite, through Drizzle, is the only store. LangGraph sets the order of the answer graph and the proposal graph. Only the graph file imports LangGraph.

A request reaches the database and the model through three named boundaries: `ArticleStore`, `SectionRetriever`, and `LanguageModel`. Accept, reject, a manual edit, and library search call `ArticleStore`. The answer steps and the proposal steps call `SectionRetriever` and `LanguageModel`. The SQLite code behind `ArticleStore` performs that write, and includes the review decision when a proposal is accepted. A route does not import Drizzle or a model vendor’s library. A step inside a graph does not import LangGraph.

This record is replaced by a later record when any of these change. Next.js, SQLite, or LangGraph is replaced. The application becomes a different kind of application. A second database is added, or a second library is used to order the graphs. A person is made to wait inside the graph, including with a LangGraph interrupt. The model is allowed to call tools on its own, even inside the graph file. Article bodies move to a file bucket. A second process of this same application, sharing the SQLite file, does not replace this record. Replacing Drizzle inside the SQLite code does not replace it either.

## Consequences

One command starts both processes. On the laptop they are two operating-system processes, on two localhost addresses. Docker Compose runs both inside one container and publishes both addresses. Two containers that share the file through a Mac folder do not lock it reliably, so Compose keeps them in one container. Both processes open the file in WAL mode. When one is writing, the other waits. Marking a product change as in progress, calling the model, and saving the proposal are three separate writes, so a proposal that takes about a minute does not block an answer. Accepting a proposal stays one write. Changing the model is a configuration change.

A crashed proposal is not continued from a saved point in the graph. The product change stays failed. A retry marks that same row as in progress again. The save cannot insert the same proposal twice. There is no file that stores a half-finished graph.

Reverting the commit that adds these libraries removes the code. That revert does not delete the SQLite file under `data/`, and it does not put the file back. Early on, deleting that ignored file returns the laptop to the articles loaded at startup. After review decisions exist only in that file, deleting it cannot be undone.

Keyword search, the quote check, login, logs, database migrations, the default model, the two run commands, full-text search, and the trace libraries are outside this record. Changing them does not replace it.
