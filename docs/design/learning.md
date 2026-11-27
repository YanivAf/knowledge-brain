# Learning

Behavior is in [the spec](../specs/learning.md). The proposal nodes that receive the decisions are in [proposals](proposals.md).

## What is kept

A review outcome is counted with its product change type and its proposal kind. An accept or an edit and accept keeps the kind. A reject counts against it. Those counts are the calculated signal: none, information, propose, or do not propose. A person can change the signal. That adjusted value is the one the next proposal follows. When a change type has both propose and do not propose, the model proposes the kind whose kept reviews exceed its rejected reviews by the most. The note is used only where there is no instruction.

No fine-tune is run. The role and the output shape stay in code.
