import assert from "node:assert/strict";
import test from "node:test";
import { sectionsFromBody } from "./sections";

test("a body without headings is one section", () => {
  const sections = sectionsFromBody("Boards", "A board holds items.");
  assert.deepEqual(sections, [{ heading: "Boards", text: "A board holds items." }]);
});

test("headings split a body", () => {
  const sections = sectionsFromBody("Article", "Intro line\n\n## Limits\n\nStandard is 250.\n\n## History\n\nKept for 30 days.");
  assert.deepEqual(sections, [
    { heading: "Article", text: "Intro line" },
    { heading: "Limits", text: "Standard is 250." },
    { heading: "History", text: "Kept for 30 days." },
  ]);
});
