import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createArticleStore, loadProvidedArticles } from "./sqlite-article-store";

function seededStore() {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-"));
  const store = createArticleStore(join(directory, "test.db"));
  const inserted = store.seedIfEmpty(loadProvidedArticles(new URL("../../data/taskflow-kb-articles.json", import.meta.url)));
  return { store, inserted };
}

test("boot loads each provided article once", () => {
  const { store, inserted } = seededStore();
  assert.equal(inserted, 30);
  assert.equal(store.countArticles(), 30);
  assert.equal(store.seedIfEmpty([]), 0);
  const article = store.getArticle("kb-001");
  assert.ok(article);
  assert.equal(article.title, "What is a board?");
  assert.equal(store.listVersions("kb-001").length, 1);
});

test("search finds an article by its text and hides an older body", () => {
  const { store } = seededStore();
  const found = store.listArticles("Free plan you can create up to 3 boards");
  assert.equal(found.some((article) => article.id === "kb-001"), true);

  const current = store.getArticle("kb-001");
  assert.ok(current);
  const saved = store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    body: "## Limits\n\nPaid plans include unlimited boards.",
  });
  assert.equal(saved.ok, true);
  assert.equal(store.listArticles("up to 3 boards").some((article) => article.id === "kb-001"), false);
  assert.equal(store.listArticles("unlimited boards").some((article) => article.id === "kb-001"), true);
  assert.equal(store.listVersions("kb-001").length, 2);
});

test("a manual edit rejects a version that is no longer current", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-001");
  assert.ok(current);
  store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    body: "First edit.",
  });
  const rejected = store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    body: "Second edit that must not land.",
  });
  assert.deepEqual(rejected, { ok: false, reason: "conflict" });
  assert.equal(store.getArticle("kb-001")?.body, "First edit.");
});

test("accepting a proposal writes the version, the sections, and the review decision together", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-008");
  assert.ok(current);
  const proposed = "Guests can comment. They cannot edit.";
  const accepted = store.publishAcceptedProposal({
    proposalId: "proposal-1",
    articleId: "kb-008",
    baseVersionId: current.versionId,
    body: proposed,
    outcome: "accept",
    reason: null,
    proposedBody: proposed,
  });
  assert.equal(accepted.ok, true);
  assert.equal(store.getArticle("kb-008")?.body, proposed);

  const again = store.publishAcceptedProposal({
    proposalId: "proposal-1",
    articleId: "kb-008",
    baseVersionId: store.getArticle("kb-008")!.versionId,
    body: "A second accept.",
    outcome: "accept",
    reason: null,
    proposedBody: proposed,
  });
  assert.deepEqual(again, { ok: false, reason: "already_decided" });
  assert.equal(store.getArticle("kb-008")?.body, proposed);
  assert.equal(store.listVersions("kb-008").length, 2);
});

test("an outdated proposal writes nothing", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-008");
  assert.ok(current);
  store.saveManualEdit({
    articleId: "kb-008",
    baseVersionId: current.versionId,
    body: "Newer article.",
  });
  const outdated = store.publishAcceptedProposal({
    proposalId: "proposal-old",
    articleId: "kb-008",
    baseVersionId: current.versionId,
    body: "Outdated proposal.",
    outcome: "accept",
    reason: null,
    proposedBody: "Outdated proposal.",
  });
  assert.deepEqual(outdated, { ok: false, reason: "conflict" });
  assert.equal(store.getArticle("kb-008")?.body, "Newer article.");
  assert.equal(store.listVersions("kb-008").length, 2);
});
