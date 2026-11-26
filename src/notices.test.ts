import assert from "node:assert/strict";
import test from "node:test";
import { adminAlert, customerAlert, questionFailure } from "./notices";

test("an empty or oversized support question is rejected before an answer", () => {
  assert.equal(questionFailure("   ", 20), "empty");
  assert.equal(questionFailure("a".repeat(21), 20), "too_long");
});

test("customer and admin alerts stay on the page", () => {
  assert.match(customerAlert("not_ready") ?? "", /Ask again from this page/);
  assert.match(customerAlert("unavailable") ?? "", /only answers support questions/);
  assert.match(adminAlert("unavailable") ?? "", /customer port/);
  assert.match(adminAlert("conflict") ?? "", /latest approved version/);
  assert.equal(customerAlert(undefined), null);
  assert.equal(adminAlert("other"), null);
});
