import assert from "node:assert/strict";
import test from "node:test";
import { asksForMissingDetail, gapIsInformative, missingDetailReply } from "./gap";

test("a single word is not registered as a gap", () => {
  assert.equal(gapIsInformative("refund"), false);
  assert.equal(gapIsInformative("  refund  "), false);
  assert.equal(gapIsInformative(""), false);
  assert.equal(gapIsInformative("how do I export a board"), true);
});

test("a single word with no retrieved section asks what knowledge could not be retrieved", () => {
  assert.equal(asksForMissingDetail("xylophone", 0), true);
  assert.equal(asksForMissingDetail("  xylophone  ", 0), true);
  assert.equal(asksForMissingDetail("xylophone", 1), false);
  assert.equal(asksForMissingDetail("how do I export a board", 0), false);
  assert.match(missingDetailReply, /what knowledge couldn't be retrieved/i);
  assert.match(missingDetailReply, /detail/i);
});
