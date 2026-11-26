# Article store

The system behavior is in [the system spec](knowledge-brain.md). This page is only the store.

## Behavior

- The provided articles are loaded into the store on boot. That load is the starting latest approved version of each article.
- An answer and a new proposal can read only the latest approved version.
- A proposal that has not been accepted is not part of any article.
- Publishing an accepted proposal, or saving a manual edit, creates a new article version and makes it the latest approved version.
- The sections of that version replace the previous sections of the same article at the same time. An answer never sees a mix of two versions.
- Older article versions remain, and can be listed.
- Search finds articles by section text, title, category, and tags, and returns a bounded set.

## Edges

- A manual edit names the article version the editor had open. If that is no longer current, the edit is rejected and the article is unchanged.
- A failed publish writes neither the new version nor the new sections.
