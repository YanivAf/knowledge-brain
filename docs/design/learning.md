# Learning

Behavior is in [the spec](../specs/learning.md). The proposal nodes that receive the decisions are in [proposals](proposals.md).

## What is kept

A review decision stores the action the proposal had, the action the reviewer left in place, the reason, the proposed body, and the body that was kept when the reviewer edited. Similar decisions are selected by the text of the new product change and by the action the earlier proposal took.

## Where it is used

The plan node and the draft node receive those decisions as text in the model input. They are examples of what enablement did last time, not a weight update. The model can still plan a bad action. The demonstration shows that, after the rejection and the reason, a similar change is planned as an update.

No fine-tune is run. No satisfaction control writes a decision. A later thumbs-down, if it is added, may open a knowledge gap for a person. It must not call publish and it must not train a model.
