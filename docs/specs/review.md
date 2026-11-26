# Review

The system behavior is in [the system spec](knowledge-brain.md). This page is only the review queue and manual edit.

## Behavior

- Enablement can browse, search, and read the latest approved version of each article, and can edit that text by hand.
- Each proposal is shown with a before/after diff. A new article has no before. A delete or archive has no after.
- Review proposals lists each proposal. Opened directly, the state filter starts on Open. A link from a product change shows that change's proposals in every state.
- The reviewer can accept, edit and accept, or reject. A reason is optional.
- A choice on one changed part of the diff updates the article text shown on the page. It is not stored. The article version and the review decision are written when that full article text is approved.
- Accepted text becomes the latest approved version immediately. Later answers use it.
- When the queue is opened, and again when the reviewer accepts, the proposal’s base version is compared with the current article version. If they differ, the proposal is shown as outdated, and accept does nothing.
- Edit and accept names the version that was edited. It is rejected when that version is no longer current, the same way a manual edit is.

## Edges

- Rejecting a proposal does not change the article.
- Two accepts of the same proposal do not create two article versions. The second finds the proposal already decided.
