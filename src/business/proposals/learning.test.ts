import assert from "node:assert/strict";
import test from "node:test";
import { calculatedSignal, countsFromOutcomes, learningText, strongLead } from "./learning";
import { LearningSignal, ReviewOutcome } from "../terms";

test("kept and rejected reviews are counted by change type and proposal kind", () => {
  const counts = countsFromOutcomes([
    { changeType: "deprecation", action: "archive", outcome: ReviewOutcome.Reject },
    { changeType: "deprecation", action: "archive", outcome: ReviewOutcome.Reject },
    { changeType: "deprecation", action: "archive", outcome: ReviewOutcome.Reject },
    { changeType: "deprecation", action: "update", outcome: ReviewOutcome.Accept },
    { changeType: "deprecation", action: "update", outcome: ReviewOutcome.EditAndAccept },
  ]);
  const archive = counts.find((count) => count.action === "archive");
  const update = counts.find((count) => count.action === "update");
  assert.equal(archive?.rejected, 3);
  assert.equal(archive?.kept, 0);
  assert.equal(strongLead(archive!), true);
  assert.equal(calculatedSignal(archive), LearningSignal.DoNotPropose);
  assert.equal(update?.kept, 2);
  assert.equal(calculatedSignal(update), LearningSignal.Information);
});

test("a strong count is an instruction and a thin count stays information", () => {
  const text = learningText([
    { changeType: "deprecation", action: "archive", kept: 0, rejected: 4 },
    { changeType: "deprecation", action: "update", kept: 1, rejected: 1 },
  ], [], "Prefer an update when only part of the feature is going away.");
  assert.match(text, /When the change type is Deprecation, do not propose archive\. Kept 0, rejected 4\./);
  assert.match(text, /Deprecation and update: kept 1, rejected 1\./);
  assert.match(text, /Context the counts do not show/);
  assert.match(text, /It does not replace an instruction/);
  assert.match(text, /Prefer an update/);
});

test("both instruction types stay, and the counts name the more probable kind", () => {
  const counts = [
    { changeType: "deprecation", action: "archive", kept: 0, rejected: 4 },
    { changeType: "deprecation", action: "update", kept: 5, rejected: 0 },
  ];
  assert.equal(calculatedSignal(counts[0]), LearningSignal.DoNotPropose);
  assert.equal(calculatedSignal(counts[1]), LearningSignal.Propose);
  const text = learningText(counts, [], "");
  assert.match(text, /do not propose archive\. Kept 0, rejected 4\./);
  assert.match(text, /propose update\. Kept 5, rejected 0\./);
  assert.match(text, /propose the kind whose kept reviews exceed its rejected reviews by the most/);
});

test("an adjusted signal replaces the calculated one", () => {
  const text = learningText(
    [{ changeType: "deprecation", action: "archive", kept: 5, rejected: 0 }],
    [{ changeType: "deprecation", action: "archive", signal: LearningSignal.DoNotPropose }],
    "",
  );
  assert.match(text, /do not propose archive/);
  assert.doesNotMatch(text, /Kept 5, rejected 0/);
});
