import assert from "node:assert/strict";
import test from "node:test";
import { asksForMissingDetail, gapIsInformative, missingDetailReply } from "./gap";

test("a single word is not registered as a gap", () => {
  assert.equal(gapIsInformative("refund"), false);
  assert.equal(gapIsInformative("  refund  "), false);
  assert.equal(gapIsInformative(""), false);
  assert.equal(gapIsInformative("how do I export a board"), true);
});

test("a single word with no retrieved section asks for more detail", () => {
  assert.equal(asksForMissingDetail("xylophone", 0), true);
  assert.equal(asksForMissingDetail("  xylophone  ", 0), true);
  assert.equal(asksForMissingDetail("xylophone", 1), false);
  assert.equal(asksForMissingDetail("how do I export a board", 0), false);
  assert.match(missingDetailReply, /detail/i);
});

test("stop words alone ask for more detail and do not search", () => {
  assert.equal(asksForMissingDetail("how", 0), true);
  assert.equal(asksForMissingDetail("how?", 0), true);
  assert.equal(asksForMissingDetail("how do i", 0), true);
});
