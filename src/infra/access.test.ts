import assert from "node:assert/strict";
import test from "node:test";
import { pathAllowed } from "./access";

test("customer mode only answers", () => {
  assert.equal(pathAllowed("customer", "/"), true);
  assert.equal(pathAllowed("customer", "/questions"), false);
  assert.equal(pathAllowed("customer", "/articles"), false);
  assert.equal(pathAllowed("customer", "/articles/kb-001"), false);
  assert.equal(pathAllowed("customer", "/changes"), false);
  assert.equal(pathAllowed("customer", "/proposals"), false);
});

test("admin mode does not answer", () => {
  assert.equal(pathAllowed("admin", "/"), true);
  assert.equal(pathAllowed("admin", "/articles"), true);
  assert.equal(pathAllowed("admin", "/articles/kb-001"), true);
  assert.equal(pathAllowed("admin", "/questions"), true);
});
