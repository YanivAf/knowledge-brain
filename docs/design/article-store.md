# Article store

Behavior is in [the spec](../specs/article-store.md). Words are in [the glossary](../glossary.md). The choice of SQLite, and what would replace it, is in [the system design](knowledge-brain.md).

## Place in the system

`ArticleStore` is the source of truth. `SectionRetriever` is the only way the answer graph and the proposal graph search. Routes and graph nodes do not issue SQL. The editor and a diff load the full article through the store. These articles are about a screen long.

## Data

An article keeps the id from the provided file, the title, category, tags, and url. An article version keeps the body, when it was written, and which version it followed. One version is current.

A section is one Markdown heading of the current article version: article id, version id, heading, and text. Sections are rebuilt from that body when the version becomes current. Full-text search covers section text, title, category, and tags.

`SectionRetriever` returns section ids, article ids, version ids, and text. A later index can change the inside of that function. Callers stay the same.

## Publish

Publish is one transaction. It inserts the article version, points the article at it, deletes that article’s previous sections, and inserts the sections of the new body. If any step fails, none of it is kept.

The fields that matter for the rest of the system are the current version id, the body, and the sections. Display fields such as title are stored with the article and are not redesigned here.

## Search

The library search and the retriever share the same full-text index. The retriever applies a limit from configuration. It does not return drafts, and it does not return sections of an older version.
