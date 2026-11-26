import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ChangeSource, ProposalAction, ReviewOutcome } from "../terms";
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
  const found = store.searchSections("Free plan you can create up to 3 boards", 8);
  assert.equal(found.some((section) => section.articleId === "kb-001"), true);

  const current = store.getArticle("kb-001");
  assert.ok(current);
  const saved = store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    title: current.title,
    category: current.category,
    tags: current.tags,
    body: "## Limits\n\nPaid plans include unlimited boards.",
  });
  assert.equal(saved.ok, true);
  assert.equal(store.searchSections("up to 3 boards", 8).some((section) => section.articleId === "kb-001"), false);
  assert.equal(store.searchSections("unlimited boards", 8).some((section) => section.articleId === "kb-001"), true);
  assert.equal(store.listVersions("kb-001").length, 2);
});

test("the library matches each column and keeps the other columns", () => {
  const { store } = seededStore();
  const listed = store.listArticles({ title: "board", category: "Boards", id: "kb-001" });
  assert.equal(listed.articles.some((article) => article.id === "kb-001"), true);
  assert.equal(listed.total, listed.articles.length);
  assert.equal(store.listArticles({ title: "board", category: "Automations" }).total, 0);
  assert.equal(store.listArticles({ category: "Board" }).total, 0);
  assert.equal(store.listCategories().includes("Boards"), true);
  assert.equal(new Set(store.listCategories()).size, store.listCategories().length);
});

test("a manual edit rejects a version that is no longer current", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-001");
  assert.ok(current);
  store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    title: "Renamed board article",
    category: current.category,
    tags: ["renamed"],
    body: "First edit.",
  });
  const rejected = store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    title: "Should not land",
    category: current.category,
    tags: current.tags,
    body: "Second edit that must not land.",
  });
  assert.deepEqual(rejected, { ok: false, reason: "conflict" });
  const kept = store.getArticle("kb-001");
  assert.equal(kept?.body, "First edit.");
  assert.equal(kept?.title, "Renamed board article");
  assert.deepEqual(kept?.tags, ["renamed"]);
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
    outcome: ReviewOutcome.Accept,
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
    outcome: ReviewOutcome.Accept,
    reason: null,
    proposedBody: proposed,
  });
  assert.deepEqual(again, { ok: false, reason: "already_decided" });
  assert.equal(store.getArticle("kb-008")?.body, proposed);
  const publishedId = store.publishedVersionId(current.versionId, proposed);
  assert.equal(publishedId, store.getArticle("kb-008")?.versionId);
  assert.equal(store.articleIdForVersion(publishedId ?? ""), "kb-008");
  assert.equal(store.versionBody(current.versionId), current.body);
  assert.equal(store.listVersions("kb-008").length, 2);
});

test("an outdated proposal writes nothing", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-008");
  assert.ok(current);
  store.saveManualEdit({
    articleId: "kb-008",
    baseVersionId: current.versionId,
    title: current.title,
    category: current.category,
    tags: current.tags,
    body: "Newer article.",
  });
  const outdated = store.publishAcceptedProposal({
    proposalId: "proposal-old",
    articleId: "kb-008",
    baseVersionId: current.versionId,
    body: "Outdated proposal.",
    outcome: ReviewOutcome.Accept,
    reason: null,
    proposedBody: "Outdated proposal.",
  });
  assert.deepEqual(outdated, { ok: false, reason: "conflict" });
  assert.equal(store.getArticle("kb-008")?.body, "Newer article.");
  assert.equal(store.listVersions("kb-008").length, 2);
});

test("one approved suggestion keeps the proposal open for the rest", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-002");
  assert.ok(current);
  assert.equal(store.saveProposals([{
    productChangeId: "CHG-9",
    articleId: "kb-002",
    title: "Create a new board",
    action: ProposalAction.Update,
    why: "The sidebar moved.",
    proposedBody: "Left sidebar.\nAnd more.",
    baseVersionId: current.versionId,
  }]), 1);
  const proposal = store.listWaitingProposals().find((item) => item.productChangeId === "CHG-9");
  assert.ok(proposal);
  const advanced = store.advanceProposal({
    proposalId: proposal.id,
    articleId: "kb-002",
    baseVersionId: current.versionId,
    body: "Left sidebar only.",
    proposedBody: "Left sidebar.\nAnd more.",
  });
  assert.equal(advanced.ok, true);
  const next = store.getProposal(proposal.id);
  assert.equal(next?.currentBody, "Left sidebar only.");
  assert.equal(next?.proposedBody, "Left sidebar.\nAnd more.");
  assert.equal(next?.baseVersionId, next?.currentVersionId);
  assert.equal(next?.decision, null);
});

test("a rejected suggestion stays readable with its outcome", () => {
  const { store } = seededStore();
  store.insertProductChange({
    id: "CHG-read",
    source: ChangeSource.Manual,
    title: "Read",
    changeType: "fix",
    plansAffected: "",
    description: "Read it.",
    publishedAt: null,
  });
  const current = store.getArticle("kb-001");
  assert.ok(current);
  assert.equal(store.saveProposals([{
    productChangeId: "CHG-read",
    articleId: "kb-001",
    title: "What is a board?",
    action: ProposalAction.Update,
    why: "Because.",
    proposedBody: "Submitted text.",
    baseVersionId: current.versionId,
  }]), 1);
  const proposal = store.listWaitingProposals().find((item) => item.productChangeId === "CHG-read");
  assert.ok(proposal);
  assert.equal(store.rejectProposal(proposal.id, "Not now", proposal.proposedBody).ok, true);
  const read = store.getProposal(proposal.id);
  assert.equal(read?.decision?.outcome, "reject");
  assert.equal(read?.decision?.proposedBody, "Submitted text.");
  const opened = store.listReviewProposals({ openedOnly: true });
  assert.equal(opened.proposals.some((item) => item.id === proposal.id), false);
  const forChange = store.listReviewProposals({ productChangeId: "CHG-read" });
  assert.equal(forChange.proposals.some((item) => item.id === proposal.id && item.outcome === "reject"), true);
});

test("product changes are listed newest published first and can be filtered by source", () => {
  const { store } = seededStore();
  store.insertProductChange({
    id: "CHG-old",
    source: ChangeSource.Feed,
    title: "Older limit",
    changeType: "update",
    plansAffected: "Standard",
    description: "Old.",
    publishedAt: "2026-11-01",
  });
  store.insertProductChange({
    id: "CHG-new",
    source: ChangeSource.Feed,
    title: "Newer limit",
    changeType: "update",
    plansAffected: "Pro",
    description: "New.",
    publishedAt: "2026-11-20",
  });
  store.insertProductChange({
    id: "manual-1",
    source: ChangeSource.Manual,
    title: "Typed change",
    changeType: "update",
    plansAffected: "",
    description: "Hand.",
    publishedAt: null,
  });
  const listed = store.listProductChangePage({});
  assert.equal(listed.changes[0]?.id, "CHG-new");
  assert.equal(listed.changes[1]?.id, "CHG-old");
  const manual = store.listProductChangePage({ source: "manual" });
  assert.deepEqual(manual.changes.map((change) => change.id), ["manual-1"]);
  const plans = store.listProductChangePage({ plans: "Pro" });
  assert.equal(plans.changes.some((change) => change.id === "CHG-new"), true);
  assert.equal(plans.changes.some((change) => change.id === "CHG-old"), false);
  assert.equal(store.getProductChange("CHG-new")?.plansAffected, "Pro");
});
