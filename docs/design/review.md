# Review

Behavior is in [the spec](../specs/review.md). The routes are in [the system design](knowledge-brain.md). Publish uses the transaction in [the article store](article-store.md).

## Queue

The queue lists proposals that are still waiting. The diff is rendered from the current article body and the proposed body stored on the proposal. The queue also reads the current version id. If it is not the proposal’s base version id, the proposal is marked outdated in the response. The row can stay waiting so the reviewer can see it. Accept will not publish it. Saving notes records the reviewer and the notes and leaves the proposal outdated.

## Accept

Accept, and edit and accept, send the version they were based on. The store publishes only when that version is still current and the proposal is still waiting. The publish and the review decision are one transaction: the new article version, the new sections, and the decision. A concurrent edit that won the version check leaves this accept with nothing written.

Edit and accept stores the reviewer’s body as the new article version, and stores both the proposed body and the kept body on the review decision so learning can see the edit.

Reject writes the decision and the optional reason, and does not touch the article.

The graph is not resumed. There is no model call on accept.

## Manual edit

The editor loads the full latest approved version. Save sends that version id. The same version check and the same publish transaction apply. A manual edit is an article version with no proposal.
