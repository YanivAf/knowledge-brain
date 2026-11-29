# Proposals

Behavior is in [the spec](../specs/proposals.md). Saving and the base version are the handoff to [review](review.md). How past decisions enter the draft is in [learning](learning.md).

## Order

`draftProposals` runs in this order. The model does not pick the next step.

```mermaid
flowchart TD
  claim[Claim the product change] --> search[Search sections]
  search --> load[Load those articles and the learning text]
  load --> draft[One model call]
  draft --> parse[Parse the plan]
  parse --> save[Save proposal rows]
  save --> stop[Stop]
```

1. Load the claimed product change.
2. `ArticleStore.searchSections` on the change title and description. The result is a bounded set of sections from the latest approved versions.
3. Load the full current body for each article id that appeared in that set, and load the learning text from past review outcomes, overrides, and the note.
4. One model call returns a JSON plan: new article, update, or archive actions, each with a reason and proposed body when needed. An update is drafted against the full current article, not only the matched section. When none of the retrieved articles need a change, the plan is one new article.
5. Code parses that JSON. Each proposal row stores the action, reason, product change id, proposed body, and base version id when the action touches an existing article. Then stop.

The before/after diff is computed later from the stored bodies. It is not a second document the model must format.

## What is stored

The proposal row holds the action, the reason, the product change, the base version id when the action touches an existing article, and the proposed body when the action has one.

At a thousand articles, step 2 still returns a bounded set, and step 4 still loads only the articles that set named.

## Failure

The admin process marks a change failed when the model call errors. A later claim can run the same steps again.