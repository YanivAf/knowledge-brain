# Review

The system behavior is in [the system spec](knowledge-brain.md). This page is only the review queue and manual edit.

## Behavior

- Enablement can browse, search, and read the latest approved version of each article, and can edit that text by hand.
- Browsing an older article version shows the category and tags saved with that version.
- Each proposal is shown with a before/after diff. A new article has no before. A delete or archive has no after.
- Review proposals lists each proposal. Opened directly, the state filter starts on Open. A link from a product change shows that change's proposals in every state. Show only open follows that state filter.
- The reviewer can accept, edit and accept, or reject. A reason is optional.
- Adopt writes one suggestion into the article text on the page when the whole changed block, with the unchanged line on each side, is still in one place. A multi-line change applies together. After Adopt is used, that button stays off for the rest of the visit, including when the old lines are pasted back. The disabled button says the suggestion was already adopted, or that it no longer applies because the article text changed. Nothing is stored until the full article text is saved.
- Accepted text becomes the latest approved version immediately. Later answers use it.
- When the queue is opened, and again when the reviewer accepts, the proposal’s base version is compared with the current article version. If they differ, the proposal is shown as outdated, and accept does nothing. Saving notes on an outdated proposal stores the notes and the reviewer. The proposal stays outdated. It is not rejected.
- Edit and accept names the version that was edited. It is rejected when that version is no longer current, the same way a manual edit is.

## Edges

- Rejecting a proposal does not change the article.
- Two accepts of the same proposal do not create two article versions. The second finds the proposal already decided.
