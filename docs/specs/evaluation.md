# Evaluation

The system behavior is in [the system spec](knowledge-brain.md). This page is only the script.

## Behavior

- Fifteen support questions are defined with expected outcomes.
- A script runs them and prints pass or fail for each, and a total.
- The script asks through the same path a person uses. It does not call the model itself.
- The questions include a single article, several articles, a plan limit, the overlap between the two guest articles, a question the articles cannot answer, a question that must be answered, a citation that must fail when the quote is not in the section, and one question whose expected answer changes only after the matching proposal is accepted.

## Edges

- An answer that cites an article the question did not expect, or that quotes text not in that article, fails.
- A decline on a question the articles support fails. An answer on a question they do not support fails.
- Before the matching proposal is accepted, the script still expects the earlier answer.
