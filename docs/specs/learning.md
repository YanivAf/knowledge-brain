# Learning

The system behavior is in [the system spec](knowledge-brain.md). This page is only how later proposals change.

## Behavior

- An accept and an edit and accept count as keeping that proposal kind. A reject counts against it. Counts are grouped by the product change's change type and the proposal kind.
- A pair with at least three reviews and a lead of two or more is an instruction when it is the only such pair for that change type. Kept more often means propose that kind. Rejected more often means do not propose it. A thinner pair, and two strong pairs for the same change type, stay information. A pair with no reviews is none.
- The calculated signal is the default. A person can change that one field. The changed value is the signal the next proposal follows, and the page marks the row adjusted. A change type can have several information or none signals, and only one instruction. Propose and do not propose are both instructions.
- A reviewer note is optional free text. It is sent only as guidance for pairs that have no instruction. It does not override an instruction.
- The role and the output shape stay in code. Manual product changes require a change type: update, new feature, or deprecation.

## Edges

- Learning does not change an article by itself. Only an accept or a manual edit does.
- A satisfaction score is not a review decision and is not an input.
