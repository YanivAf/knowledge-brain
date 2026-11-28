# Answers

Behavior is in [the spec](../specs/answers.md). The customer chat calls a server action on the home page. The result is one JSON object, after the quote check.

## Order

`draftAnswer` runs in a fixed order. The model does not choose the next step.

1. `ArticleStore.searchSections` reads sections of the latest approved versions. The question is tokenized; stop words are dropped. An optional category narrows by article category. If there are no useful search terms, nothing is queried and the flow stops before the model.
2. If no section is returned and the question asks for more detail (a single word or only stop words), the chat asks for detail. Nothing is stored and the model is not called.
3. If no section is returned and a category is chosen, the chat offers other categories or a search across all categories. A knowledge gap is not stored yet when widening is allowed.
4. If no section is returned otherwise, a knowledge gap may be stored and the flow stops. The model is not called.
5. When sections exist, one model call returns JSON: whether the question is supported, the answer text, article ids, and verbatim quotes. The model has no tools and cannot search again.
6. Code keeps the answer only when the draft is supported, each quote is at least eight characters and appears in the retrieved section text for that article, and at least one citation remains. Otherwise the draft is discarded. When a category is still chosen and widening is allowed, step 3 can run instead of storing a gap.
7. Nothing the model returns overrides step 6. There is no confidence field and no second judge model.

## What the asker sees

The chat shows a loading state while the server action runs. The answer text, the widen prompt, the detail prompt, or the decline appears in one response. Tokens are not streamed.

Proposal drafting is separate. A proposal appears when its row is saved.

## Models

`ANSWER_DRAFT_MODEL` is the only model id for this path. Swapping it is a configuration change. The quote check stays in code.