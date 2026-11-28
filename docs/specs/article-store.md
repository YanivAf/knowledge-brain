# Article store

The system behavior is in [the system spec](knowledge-brain.md). This page is only the store.

## Behavior

- The provided articles are loaded into the store on boot. That load is the starting latest approved version of each article.
- An answer and a new proposal can read only the latest approved version.
- A proposal that has not been accepted is not part of any article.
- Publishing an accepted proposal creates a new article version, replaces that article’s sections, and records the review decision, together. That version is the latest approved version.
- Saving a manual edit creates a new article version and replaces that article’s sections, together, with no review decision.
- An answer never sees a mix of two versions.
- Older article versions remain, and can be listed. An article version keeps the category and tags saved with its body.
- Search finds articles by section text, title, category, and tags, and returns a bounded set.

## Edges

- A manual edit names the article version the editor had open. If that is no longer current, the edit is rejected and the article is unchanged.
- A failed publish writes nothing: not the new version, not the sections, and not a review decision.
