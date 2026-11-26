# Evaluation

Behavior is in [the spec](../specs/evaluation.md). The answer rules it locks are in [answers](answers.md).

## How a question passes

Each case names the question and the expected kind of result: a cited answer, or a knowledge gap. Where an answer is expected, the case names the article ids and a fact the text must contain. The quote check is already inside `POST /questions`. The script also fails a case whose returned quote is not in the article body it loaded from the store, so a broken check cannot hide behind a green script.

The guest articles kb-008 and kb-009 disagree. That case expects the answer to cite the articles it used and not to invent a single permission the text does not state. The case that must fail closed is a quote planted outside the retrieved section. The before-and-after case runs once against the starting knowledge base and once after the matching proposal is accepted.

The script prints one line per case and a count. A failed case also writes a log line with the articles it expected, the articles that were cited, and, when a quote fails, whether that quote would still match after markdown and spacing are ignored. The ask path logs the retrieved articles, the citations it kept, the citations it dropped, and a model failure with the question and model id. The script does not call a judge model. There is no satisfaction table.

## Bonus

Labeled checks on proposal actions, such as the right action and the new fact present in the body, are a bonus after the answering script is real. They are not part of the fifteen.
