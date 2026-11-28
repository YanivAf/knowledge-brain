import assert from "node:assert/strict";
import test from "node:test";
import { ftsMatchQuery, questionIsOnlyStopWords, retrievalTerms } from "./retrieval-query";

test("stop words alone do not produce an fts match", () => {
  assert.equal(ftsMatchQuery("how"), "");
  assert.equal(ftsMatchQuery("how?"), "");
  assert.equal(ftsMatchQuery("how do i"), "");
  assert.equal(questionIsOnlyStopWords("how"), true);
  assert.equal(questionIsOnlyStopWords("how?"), true);
  assert.equal(questionIsOnlyStopWords("how do i"), true);
});

test("a real term is kept and stop words are dropped", () => {
  const match = ftsMatchQuery("How do I create a board");
  assert.match(match, /board/);
  assert.doesNotMatch(match, /\bhow\b/i);
  assert.equal(questionIsOnlyStopWords("How do I create a board"), false);
  assert.deepEqual(retrievalTerms("create board").useful, ["create", "board"]);
});