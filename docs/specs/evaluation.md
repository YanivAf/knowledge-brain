# Evaluation

The system behavior is in [the system spec](knowledge-brain.md). This page is only the script.

## Behavior

- Fifteen support questions are fixed. Each names the kind of question and the expected outcome: a cited answer, a decline, no gap, or an answer that follows an accepted proposal. The script prints that kind, the outcome, the cited article ids, and the reason on a fail.
- The script loads the provided articles and the changelog into a new database, runs the ask flow a person uses, and deletes that database when it finishes. It does not open the database the app is editing. A quote passes when it is in the latest version of the cited article. A quote that exists only in an older version fails. A decline of a real question is stored as a gap. A single word is not.
- One question is asked again after the script accepts the Classic Gantt proposal. If that proposal updates the article, a citation has to quote text the accepted version added. If it archives the article, the answer does not cite it. A fact that other live articles still state can still be answered from those articles.
- A model response of 429 or 503 is tried again. Those statuses are demand, not a wrong answer.
- After the fifteen, the same script prints a proposal bonus from a second fresh database. A limit correction must update the article and keep a sentence the change did not touch. A change whose retrieved articles need no edit stores one new article. A do-not-archive instruction plus a note updates Classic Gantt and keeps dependencies. A propose-archive instruction archives it. Those lines are not part of the fifteen.

## Edges

- A quote that is not in the latest version of the cited article fails, including a quote that matches only an older version.
- A decline that is not recorded as missing knowledge fails, except a single word, which must not be stored.
- The proposal bonus failing does not change the fifteen-question count. The script still exits with a failure.
