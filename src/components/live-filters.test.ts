import assert from "node:assert/strict";
import test from "node:test";
import { filterQuery } from "./live-filters";

test("a filter request keeps the filled fields as one query", () => {
  assert.equal(filterQuery([
    ["id", ""],
    ["title", " board "],
    ["view", "1"],
    ["opened", "1"],
  ]), "title=board&view=1&opened=1");
  assert.equal(filterQuery([["plans", "   "], ["source", ""]]), "");
});
