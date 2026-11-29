import assert from "node:assert/strict";
import test from "node:test";
import { filterQuery, sameFilterQuery } from "./live-filters";

test("a filter request keeps the filled fields as one query", () => {
  assert.equal(filterQuery([
    ["id", ""],
    ["title", " board "],
    ["view", "1"],
    ["opened", "1"],
  ]), "title=board&view=1&opened=1");
  assert.equal(filterQuery([["plans", "   "], ["source", ""]]), "");
});

test("the same filters match in either order", () => {
  assert.equal(sameFilterQuery("live=1&status=Live", "status=Live&live=1"), true);
  assert.equal(sameFilterQuery("live=0", "live=1&status=Live"), false);
  assert.equal(sameFilterQuery("", ""), true);
});
