# Answers

Behavior is in [the spec](../specs/answers.md). The customer chat calls a server action on the home page. The result is one object, after the quote check.

## Order

The graph has no branch the model can choose.

1. `SectionRetriever` reads approved sections. If it returns none, the store writes a knowledge gap and the node returns. `LanguageModel` is not called.
2. The draft node sends only those sections. The model returns the answer, the article ids, and verbatim quotes. The node has no tool.
3. The verify node sends the draft and the same sections. It returns each claim, the quote for that claim, and whether the question is supported.
4. Code keeps the answer only when every quote is a substring of a retrieved section, every article id was retrieved, and the question is supported. Otherwise the draft is dropped, a knowledge gap is stored, and the response abstains.
5. Nothing the model returns can override step 4. Retrieval rank is a log field. It is not a threshold. The response has no confidence field.

## What the asker sees

The response is a stream of status events: searching, the articles found, checking. The answer text, or the knowledge gap, is a later event. Tokens from the draft node are not forwarded. Sending them would show a sentence the check might still reject.

Proposal drafting is not on this stream. A proposal appears when its row is saved.

## Models

Answer draft and answer verify have separate model ids in configuration. They may be the same free-tier model until the fifteen questions show that the check is too strict or too loose. Swapping a model does not change the nodes.
