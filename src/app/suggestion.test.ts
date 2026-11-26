import assert from "node:assert/strict";
import test from "node:test";
import { articleAfterApproval, documentFromChoices, proposalAfterRejection, publishedAgainstProposal, savedReviewOutcome, suggestionHunks } from "./suggestion";

test("unchanged rows stay out of the suggestions", () => {
  const before = "Keep this.\nClick the right sidebar.\nAlso keep this.\nFree plan.";
  const after = "Keep this.\nClick the left sidebar.\nAlso keep this.\nPaid plan.";
  const hunks = suggestionHunks(before, after);
  assert.equal(hunks.length, 2);
  assert.deepEqual(hunks[0], [
    { kind: "delete", text: "Click the right sidebar." },
    { kind: "add", text: "Click the left sidebar." },
  ]);
  assert.deepEqual(hunks[1], [
    { kind: "delete", text: "Free plan." },
    { kind: "add", text: "Paid plan." },
  ]);
  assert.equal(hunks.some((hunk) => hunk.some((line) => line.text === "Keep this.")), false);
});

test("the published article is shown once, with proposal lines removed and kept lines added", () => {
  assert.deepEqual(publishedAgainstProposal("Keep.\nMonthly.", "Keep.\nWeekly."), [
    { kind: "same", text: "Keep." },
    { kind: "delete", text: "Monthly." },
    { kind: "add", text: "Weekly." },
  ]);
});

test("a carriage return does not count as a changed row", () => {
  assert.deepEqual(
    suggestionHunks("Click the right sidebar.\r\nDone.", "Click the right sidebar.\nDone."),
    [],
  );
});

test("ignored suggestions stay out of the document until the adopted ones are applied together", () => {
  const before = "Keep this.\nRight.\nFree plan.";
  const after = "Keep this.\nLeft.\nPaid plan.";
  assert.equal(documentFromChoices(before, after, []), before);
  assert.equal(documentFromChoices(before, after, [0]), "Keep this.\nLeft.\nFree plan.");
  assert.equal(documentFromChoices(before, after, [0, 1]), "Keep this.\nLeft.\nPaid plan.");
});

test("saving the suggestion unchanged approves it, and a changed article is edited and approved", () => {
  assert.equal(savedReviewOutcome("Click the left sidebar.", "Click the left sidebar."), "accept");
  assert.equal(savedReviewOutcome("Click the left sidebar.\r\n", "Click the left sidebar.\n"), "accept");
  assert.equal(savedReviewOutcome("Click the left sidebar.", "Click the right sidebar."), "edit_and_accept");
});

test("approving one suggestion leaves the other row for later", () => {
  const before = "Keep this.\nRight.\nFree plan.";
  const after = "Keep this.\nLeft.\nPaid plan.";
  assert.equal(articleAfterApproval(before, after, 0), "Keep this.\nLeft.\nFree plan.");
  assert.equal(proposalAfterRejection(before, after, 0), "Keep this.\nRight.\nPaid plan.");
});
