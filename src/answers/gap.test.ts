import assert from "node:assert/strict";
import test from "node:test";
import { gapIsInformative } from "./gap";

test("a single word is not registered as a gap", () => {
  assert.equal(gapIsInformative("refund"), false);
  assert.equal(gapIsInformative("  refund  "), false);
  assert.equal(gapIsInformative(""), false);
  assert.equal(gapIsInformative("how do I export a board"), true);
});
