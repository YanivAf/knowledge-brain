# Proposals

Behavior is in [the spec](../specs/proposals.md). Saving and the base version are the handoff to [review](review.md). How past decisions enter the draft is in [learning](learning.md).

## Order

The nodes run in this order. The model does not pick the next node.

1. Load the claimed product change.
2. Retrieve sections from the latest approved versions.
3. Choose the affected articles from those sections.
4. Plan the actions: new article, update, or delete or archive, each with a reason.
5. Draft the next full body for each action. An update is given the current article, not only the matched section. A new article is given the product change and the nearby articles so it does not copy them by accident. A delete or archive has no next body.
6. Save one proposal per action, with the reason, the product change id, the next body when there is one, and the base version id. Then stop.

The before/after diff is computed later from the stored bodies. It is not a second document the model must format.

## What is stored

The proposal row holds the action, the reason, the product change, the base version id when the action touches an existing article, and the proposed body when the action has one. The plan node’s choice is data. Create, update, and archive are not three code paths with three products.

At a thousand articles, step 2 still returns a bounded set, and step 5 still loads only the articles that set named.

## Failure

If the graph fails before the save, change intake leaves the product change failed and nothing is published. A retry claims that row again. Proposals already saved for that change are not duplicated: the save is unique on the product change, the article (or the new title), and the action.
