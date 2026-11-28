# Article store

Behavior is in [the spec](../specs/article-store.md). Words are in [the glossary](../glossary.md). The choice of SQLite, and what would replace it, is in [the system design](knowledge-brain.md).

## Place in the system

`ArticleStore` is the source of truth. Bounded section search is `searchSections` on the store. Routes and business functions do not issue SQL. The editor and a diff load the full article through the store. These articles are about a screen long.

## Data

An article keeps the id from the provided file, the title, category, tags, and url. An article version keeps the body, the category and tags saved with that body, when it was written, and which version it followed. One version is current.

A section is one Markdown heading–bounded part of that version’s body: a **heading** and **text**. When a version becomes current, the body is split on headings and each part is written to the `sections_fts` index. There is no separate sections table. Each FTS row also carries the article **title**, **category**, and **tags** so search can match them. Only **heading** and **text** are sent to the answer model; tags and title affect retrieval rank, not quotable body.

`searchSections` returns article id, title, url, version id, heading, and text for each hit. A later index can change the inside of that function. Callers stay the same.

## Publish

Both processes open this file in WAL mode and wait when the other holds the write lock. Publish is one transaction, owned by the SQLite adapter. The transaction inserts the article version, points the article at it, and replaces that article’s FTS sections. When the publish accepts a proposal, it also writes the review decision. If the version check fails, or any step fails, nothing is written. A second accept finds the proposal already decided. A manual edit uses the same transaction with no review decision.

The claim that starts a proposal, and the save that finishes it, are their own writes. The model call sits between them and holds no lock.

## Search

The library filter and the retriever share the same FTS index. The retriever applies a limit from configuration. It does not return drafts, and it does not return sections of an older version.