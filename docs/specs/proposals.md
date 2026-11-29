# Proposals

The system behavior is in [the system spec](knowledge-brain.md). This page is only how proposals are made.

## Behavior

- Every stored product change produces proposals. When the retrieved articles need no change, the draft proposes one new article instead of stopping with nothing.
- The actions are a new article, an update, or a delete or archive. An update includes the exact next body, so the review queue can show the change.
- Each proposal says why, and names the product change that triggered it.
- A proposal is pinned to the article version it was written against. A new article has no earlier version.
- The graph stops when the proposals are saved. It does not accept them.

## Edges

- One product change may produce several proposals.
- An update is written against the full current article, not against a single section alone.
- A second run of the same product change does not insert a second set of proposals. That rule is shared with change intake.
