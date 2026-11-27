# Evaluation

The system behavior is in [the system spec](knowledge-brain.md). This page is only the script.

## Behavior

- Up to fifteen support questions are built from the latest articles when the script starts. Each one matches at least one latest section, so the model is asked. The script prints what each one evaluates, and the question it asked.
- A script runs them and prints pass or fail for each, and a total.
- The script runs the ask flow a person uses, on a copy of the database. It deletes that copy when it finishes. Gaps and visits from the run stay on the copy.
- The questions are not saved facts. Editing, replacing, or archiving an article changes the questions the next run asks. The checks stay the same until the answer rules change.
- A quote passes when it is in the latest version of the cited article, using the same check the answer uses. A quote that exists only in an older version fails.
- The questions are ones a latest article already asks, or a task a latest article names. The model must answer those and cite that article. When the same question adds a fact no article contains, the model must decline. A chosen category is the only category the answer may cite.

## Edges

- A quote that is not in the latest version of the cited article fails, including a quote that matches only an older version.
- A decline on a question whose latest text contains the asked words fails. An answer that states a fact present in no latest article fails.
- A decline whose recorded kind does not follow retrieval fails. No sections is a missing gap. Sections that do not answer the question is an unsupported gap.
