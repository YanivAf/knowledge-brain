# Answers

The system behavior is in [the system spec](knowledge-brain.md). This page is only answering.

## Behavior

- Every support question is answered by this path. There is no second path that calls the model on its own.
- The answer uses only sections of the latest approved version, and it cites those articles.
- When no section is retrieved, the question is declined, a knowledge gap is stored, and the generator is not called.
- A draft that the check does not accept is discarded. The asker sees the knowledge gap, not the draft.
- The screen shows status as soon as work starts. The answer text appears only after the check has accepted it.
- The model cannot publish, cannot read a proposal, and cannot search again while drafting.

## Edges

- A quote that is not in a retrieved section, or an article id that was not retrieved, is a failed check. The result is a knowledge gap.
- A question the articles do support is answered. Declining that question is a failed outcome in the evaluation.
