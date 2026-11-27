# Evaluation

Behavior is in [the spec](../specs/evaluation.md). The answer rules it locks are in [answers](answers.md).

## How a question passes

Each case names the question and the expected kind of result: a cited answer, a decline, no stored gap, or an answer that follows an accepted proposal. Where an answer is expected, the case names the article ids when only one article can say it, and the facts a citation must contain when more than one article can. The quote check is already inside the ask flow. The script also fails a case whose returned quote is not in the latest body of the cited article.

The questions are fixed. Each run loads the provided article file and changelog into a new database, so an edit in the app cannot make a later run fail. The script itself moves one fact into an older version and archives one article before those two questions. It asks the Classic Gantt question before any proposal is accepted, accepts that proposal, and asks it again.

The script prints one line per case and a count. The ask path logs the retrieved articles and the citations it kept. The script does not call a judge model. There is no satisfaction table.

## Bonus

Labeled checks on proposal actions, such as the right action and the new fact present in the body, are a bonus after the answering script is real. They are not part of the fifteen.
