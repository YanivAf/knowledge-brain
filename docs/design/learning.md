# Learning

Behavior is in [the spec](../specs/learning.md). The proposal nodes that receive the decisions are in [proposals](proposals.md).

## What is kept

A review outcome is counted with its product change type and its proposal kind. An accept or an edit and accept keeps the kind. A reject counts against it. Those counts are the calculated signal: none, information, or one instruction, which is propose or do not propose. Two strong counts for the same change type stay information, because two instructions would contradict. A person can change the signal. That adjusted value is the one the next proposal follows. The note is used only where there is no instruction. The model does not choose which signal wins.

No fine-tune is run. The role and the output shape stay in code.
