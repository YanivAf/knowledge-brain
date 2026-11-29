import assert from "node:assert/strict";
import test from "node:test";
import { adoptDisabledReason, adoptSuggestion, canAdopt, documentFromChoices, publishedAgainstProposal, savedReviewOutcome, suggestionHunks } from "./suggestion";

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
  const before = "Keep this.\nRight.\nAlso keep this.\nFree plan.";
  const after = "Keep this.\nLeft.\nAlso keep this.\nPaid plan.";
  assert.equal(documentFromChoices(before, after, []), before);
  assert.equal(documentFromChoices(before, after, [0]), "Keep this.\nLeft.\nAlso keep this.\nFree plan.");
  assert.equal(documentFromChoices(before, after, [0, 1]), "Keep this.\nLeft.\nAlso keep this.\nPaid plan.");
});

test("saving the suggestion unchanged approves it, and a changed article is edited and approved", () => {
  assert.equal(savedReviewOutcome("Click the left sidebar.", "Click the left sidebar."), "accept");
  assert.equal(savedReviewOutcome("Click the left sidebar.\r\n", "Click the left sidebar.\n"), "accept");
  assert.equal(savedReviewOutcome("Click the left sidebar.", "Click the right sidebar."), "edit_and_accept");
  assert.equal(savedReviewOutcome("Same body.", "Same body.", "Old title", "Old title"), "accept");
  assert.equal(savedReviewOutcome("Same body.", "Same body.", "Old title", "New title"), "edit_and_accept");
});

test("adjacent changed rows are one suggestion", () => {
  const before = "Keep this.\nRight.\nFree plan.";
  const after = "Keep this.\nLeft.\nPaid plan.";
  assert.equal(suggestionHunks(before, after).length, 1);
  assert.equal(documentFromChoices(before, after, [0]), after);
  assert.equal(documentFromChoices(before, after, []), before);
});

test("adopt replaces the old text only while that text is still in the article", () => {
  const before = "Keep this.\nRight.\nFree plan.";
  const after = "Keep this.\nLeft.\nPaid plan.";
  assert.equal(canAdopt(before, before, after, 0), true);
  assert.equal(adoptSuggestion(before, before, after, 0), after);
  const edited = "Keep this.\nRight.\nCustom plan.";
  assert.equal(canAdopt(edited, before, after, 0), false);
  assert.equal(adoptSuggestion(edited, before, after, 0), edited);
  assert.equal(adoptDisabledReason(before, before, after, 0), null);
  assert.equal(adoptDisabledReason(after, before, after, 0), "This suggestion was already adopted.");
  assert.equal(adoptDisabledReason(edited, before, after, 0), "This suggestion no longer applies because the article text changed.");
});

test("an added row is inserted beside the line that still follows it", () => {
  const before = "Keep this.\nDone.";
  const after = "Keep this.\nAlso this.\nDone.";
  assert.equal(adoptSuggestion(before, before, after, 0), after);
  assert.equal(canAdopt(after, before, after, 0), false);
});

test("a suggestion stays adopted when the old lines are pasted somewhere else", () => {
  const before = "Keep this.\nRight.\nFree plan.";
  const after = "Keep this.\nLeft.\nPaid plan.";
  const adopted = adoptSuggestion(before, before, after, 0);
  const pasted = `${adopted}\nKeep this.\nRight.\nFree plan.`;
  assert.equal(canAdopt(pasted, before, after, 0), false);
  assert.equal(adoptDisabledReason(pasted, before, after, 0), "This suggestion was already adopted.");
  assert.equal(adoptDisabledReason(before, before, after, 0, true), "This suggestion was already adopted.");
});

test("a repeated block is left unchanged when more than one place matches", () => {
  const before = "Keep this.\nRight.\nDone.";
  const after = "Keep this.\nLeft.\nDone.";
  const twice = `${before}\n${before}`;
  assert.equal(canAdopt(twice, before, after, 0), false);
  assert.equal(adoptSuggestion(twice, before, after, 0), twice);
  assert.equal(adoptDisabledReason(twice, before, after, 0), "This suggestion no longer applies because the article text changed.");
});

test("the same old line outside the surrounding lines is left in place", () => {
  const before = "Keep this.\nRight.\nDone.";
  const after = "Keep this.\nLeft.\nDone.";
  assert.equal(adoptSuggestion(`Right.\n${before}`, before, after, 0), "Right.\nKeep this.\nLeft.\nDone.");
});

test("a multi-line suggestion is adopted only while the old lines stay together", () => {
  const before = "Keep this.\nRight.\nFree plan.\nDone.";
  const after = "Keep this.\nLeft.\nPaid plan.\nDone.";
  assert.equal(suggestionHunks(before, after).length, 1);
  assert.equal(adoptSuggestion(before, before, after, 0), after);
  const split = "Keep this.\nRight.\nNote.\nFree plan.\nDone.";
  assert.equal(canAdopt(split, before, after, 0), false);
  assert.equal(adoptSuggestion(split, before, after, 0), split);
});
