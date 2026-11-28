import assert from "node:assert/strict";
import test from "node:test";
import { loadProvidedArticles, createArticleStore } from "../../infra/store/sqlite-article-store";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { draftAnswer } from "./draft";
import type { LanguageModel } from "../../infra/model/language-model";

const failingModel: LanguageModel = {
  complete: async () => '{"supported":false,"answer":"","citations":[]}',
};

function seededStore() {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-"));
  const store = createArticleStore(join(directory, "test.db"));
  store.seedIfEmpty(loadProvidedArticles(new URL("../../../data/taskflow-kb-articles.json", import.meta.url)));
  return store;
}

test("a scoped miss offers widen before a gap is stored", async () => {
  const store = seededStore();
  const before = store.listGaps().length;
  const result = await draftAnswer({
    store,
    model: failingModel,
    modelId: "test",
    retrievalLimit: 8,
    question: "How do I export a board to a stone tablet?",
    category: "Automations",
    actorId: null,
  });
  assert.deepEqual(result, { outcome: "gap", widenCategory: "Automations" });
  assert.equal(store.listGaps().length, before);
});

test("eval can decline in a category without widening", async () => {
  const store = seededStore();
  const result = await draftAnswer({
    store,
    model: failingModel,
    modelId: "test",
    retrievalLimit: 8,
    question: "How do I export a board to a stone tablet?",
    category: "Automations",
    actorId: null,
    allowCategoryWiden: false,
  });
  assert.equal(result.outcome, "gap");
  assert.equal(result.widenCategory, undefined);
  assert.ok(store.listGaps().length > 0);
});