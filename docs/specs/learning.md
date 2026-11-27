# Learning

The system behavior is in [the system spec](knowledge-brain.md). This page is only how later proposals change.

## Behavior

- An accept and an edit and accept count as keeping that proposal kind. A reject counts against it. Counts are grouped by the product change's change type and the proposal kind.
- A pair with at least three reviews and a lead of two or more is an instruction. Kept more often means propose that kind. Rejected more often means do not propose it. A thinner pair stays information. A pair with no reviews is none.
- The calculated signal is the default. A person can change that one field. The changed value is the signal the next proposal follows, and the page marks the row adjusted. When a change type has both propose and do not propose, the model proposes the kind whose kept reviews exceed its rejected reviews by the most. If no kind was kept more often, it follows the do not propose instructions.
- Context is optional free text for what the counts do not show. The next proposal reads it with the signals. It does not replace Propose or Do not propose. A pair with no instruction is set with the signal control.
- The role and the output shape stay in code. Manual product changes require a change type: update, new feature, or deprecation.

## Edges

- Learning does not change an article by itself. Only an accept or a manual edit does.
- A satisfaction score is not a review decision and is not an input.
