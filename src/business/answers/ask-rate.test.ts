import assert from "node:assert/strict";
import test from "node:test";
import { resetAskSlots, takeAskSlot } from "./ask-rate";

test("a customer can ask up to the limit, then must wait", () => {
  resetAskSlots();
  const start = 1_000;
  assert.equal(takeAskSlot(7, 3, start), true);
  assert.equal(takeAskSlot(7, 3, start + 1), true);
  assert.equal(takeAskSlot(7, 3, start + 2), true);
  assert.equal(takeAskSlot(7, 3, start + 3), false);
  assert.equal(takeAskSlot(8, 3, start + 3), true);
  assert.equal(takeAskSlot(7, 3, start + 60_000), true);
});