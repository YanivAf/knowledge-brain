import assert from "node:assert/strict";
import test from "node:test";
import { namedCategory } from "./named-category";

const categories = ["Boards", "Plans & Billing"];

test("a typed category name is the same category as the suggestion, in any capitalization", () => {
  assert.equal(namedCategory("boards", categories), "Boards");
  assert.equal(namedCategory("  BOARDS  ", categories), "Boards");
  assert.equal(namedCategory("plans & billing", categories), "Plans & Billing");
});

test("a question that is not only a category name stays a question", () => {
  assert.equal(namedCategory("how do boards work", categories), undefined);
  assert.equal(namedCategory("board", categories), undefined);
  assert.equal(namedCategory("", categories), undefined);
});
