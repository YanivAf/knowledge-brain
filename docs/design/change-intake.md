# Change intake

Behavior is in [the spec](../specs/change-intake.md). Manual entry is `POST /changes` in [the system design](knowledge-brain.md). The poller has no route.

## Feed

The admin process is the only poller. The customer process does not start one. On boot of the admin process, the CSV is available from a local mock endpoint. The poller reads that file directly, on the interval in configuration, and stores rows it has not seen. It does not request the endpoint. The file’s change id is the unique key. CHG-004 is its own product change. It is not folded into CHG-001 by the intake. The proposal graph sees the text of the change it was given.

A free-text change gets an id at insert. The source is recorded so a person can tell the feed from a typed change. The proposal graph does not branch on that source.

## Claim

The status values are received, proposing, proposed, and failed. The poller, or the retry of a failed row, sets proposing only if the row is still received or failed. That compare-and-set is the claim. The graph runs after the claim. Proposed is set when the proposals for that change have been saved. Failed is set when the graph throws, and the row can be claimed again.

The unique key on the change id makes a second insert impossible. The claim makes a second overlapping run impossible.
