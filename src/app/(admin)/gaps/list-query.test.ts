import assert from "node:assert/strict";
import test from "node:test";
import { gapsNavHref, gapsReturnHref, hidesResolved } from "./list-query";

test("resolved gaps stay hidden until the list asks to show them", () => {
  assert.equal(hidesResolved(undefined), true);
  assert.equal(hidesResolved("1"), true);
  assert.equal(hidesResolved("0"), false);
  assert.equal(gapsReturnHref(true), "/gaps");
  assert.equal(gapsReturnHref(false), "/gaps?hideResolved=0");
});

test("opening Gaps uses the default list, and a second click keeps the current query", () => {
  assert.equal(gapsNavHref("/changes", "hideResolved=0"), "/gaps");
  assert.equal(gapsNavHref("/gaps", ""), "/gaps");
  assert.equal(gapsNavHref("/gaps", "hideResolved=0"), "/gaps?hideResolved=0");
});
