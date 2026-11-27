# Change intake

The system behavior is in [the system spec](knowledge-brain.md). This page is only how a product change enters.

## Behavior

- The provided changelog is exposed as a mock feed. The admin process reads that same file on its interval. It does not request the feed. The customer process does not poll. Enablement does not press a button to run the poll.
- Each product change from that file is stored once, using its change id.
- Enablement can submit a free-text product change. That change is stored once, with its own id, and follows the same proposal path.
- A product change moves from received, to proposing, to proposed. A run that cannot reach the model stays failed and can be retried. A run that saves no proposal is finished, because the change did not call for one, and it is not retried. It is not proposed twice.
- The response to a manual change means the change was stored. It does not mean proposals already exist.

## Edges

- A poll that sees a change id already stored does nothing with that row.
- A restart after the row is claimed, and before proposals are saved, retries the run. It does not insert a second product change.
