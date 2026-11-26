import assert from "node:assert/strict";
import test from "node:test";
import { ChangeSource, DraftStatus, ReviewOutcome, StatusTone } from "../terms";
import { actionTone, draftLabel, draftTone, outcomeLabel, proposalTone, sourceLabel } from "./change-status";

test("a saved draft and a suggestion outcome use different names", () => {
  assert.equal(draftLabel("proposed"), "Saved");
  assert.equal(draftLabel("failed"), "Failed");
  assert.equal(outcomeLabel(null), "Open");
  assert.equal(outcomeLabel(ReviewOutcome.Accept), "Approved");
  assert.equal(outcomeLabel(ReviewOutcome.EditAndAccept), "Edited and approved");
  assert.equal(outcomeLabel(ReviewOutcome.Reject), "Rejected");
  assert.equal(sourceLabel(ChangeSource.Feed), "Automatic");
  assert.equal(sourceLabel(ChangeSource.Manual), "Manual");
  assert.equal(draftTone(DraftStatus.Proposed), StatusTone.Positive);
  assert.equal(draftTone(DraftStatus.Received), StatusTone.Neutral);
  assert.equal(draftTone(DraftStatus.Failed), StatusTone.Negative);
  assert.equal(draftLabel(DraftStatus.NoProposal), "No proposal");
  assert.equal(draftTone(DraftStatus.NoProposal), StatusTone.Neutral);
  assert.equal(proposalTone(null, false), StatusTone.Neutral);
  assert.equal(proposalTone(null, true), StatusTone.Warn);
  assert.equal(proposalTone(ReviewOutcome.Accept, false), StatusTone.Positive);
  assert.equal(proposalTone(ReviewOutcome.EditAndAccept, false), StatusTone.Positive);
  assert.equal(proposalTone(ReviewOutcome.Reject, false), StatusTone.Negative);
  assert.equal(actionTone("new"), StatusTone.Positive);
  assert.equal(actionTone("update"), StatusTone.Info);
  assert.equal(actionTone("archive"), StatusTone.Negative);
});
