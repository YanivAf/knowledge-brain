import assert from "node:assert/strict";
import test from "node:test";
import { formatWhen } from "./format-when";

test("an instant is shown in the requested timezone, and a calendar day stays that day", () => {
  assert.equal(formatWhen("2026-11-27T00:30:00.000Z", "Asia/Tokyo"), "Nov 27, 2026, 9:30 AM");
  assert.equal(formatWhen("2026-11-01"), "Nov 1, 2026");
  assert.equal(formatWhen("not a date"), "not a date");
});
