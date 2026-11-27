import assert from "node:assert/strict";
import test from "node:test";
import { supportCases } from "./eval-grade";

test("the support questions stay available from the answers module", () => {
  assert.equal(supportCases().length, 15);
});
