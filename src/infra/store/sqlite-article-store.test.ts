import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { archivedArticleBody } from "../../business/proposals/archive.constants";
import { ChangeSource, DraftStatus, GapKind, GapStatus, ProposalAction, ProposalListState, ReviewOutcome } from "../../business/terms";
import { createArticleStore, loadProvidedArticles } from "./sqlite-article-store";

function seededStore() {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-"));
  const store = createArticleStore(join(directory, "test.db"));
  const inserted = store.seedIfEmpty(loadProvidedArticles(new URL("../../../data/taskflow-kb-articles.json", import.meta.url)));
  return { store, inserted };
}

test("a proposing change is claimed again after it is marked failed", () => {
  const { store } = seededStore();
  store.insertProductChange({
    id: "CHG-stuck",
    source: ChangeSource.Manual,
    title: "Stuck draft",
    changeType: "update",
    plansAffected: "",
    description: "The process died while proposing.",
    publishedAt: null,
  });
  assert.equal(store.claimProductChange("CHG-stuck"), true);
  assert.equal(store.getProductChange("CHG-stuck")?.status, DraftStatus.Proposing);
  assert.equal(store.claimProductChange("CHG-stuck"), false);
  store.failProposingChanges();
  assert.equal(store.getProductChange("CHG-stuck")?.status, DraftStatus.Failed);
  assert.equal(store.claimProductChange("CHG-stuck"), true);
  assert.equal(store.getProductChange("CHG-stuck")?.status, DraftStatus.Proposing);
});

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
  assert.equal(store.searchSections("how", 8).length, 0);
  assert.equal(store.searchSections("how?", 8).length, 0);
  assert.equal(store.searchSections("how do i", 8).length, 0);
});

test("the library matches each column and keeps the other columns", () => {
  const { store } = seededStore();
  const listed = store.listArticles({ title: "board", category: "Boards", id: "kb-001" });
  assert.equal(listed.articles.some((article) => article.id === "kb-001"), true);
  assert.equal(listed.total, listed.articles.length);
  assert.equal(store.listArticles({ title: "board", category: "Automations" }).total, 0);
  assert.equal(store.listArticles({ category: "Board" }).total, 0);
  assert.equal(store.listArticles({ id: "kb-001" }).articles[0]?.tags.includes("boards"), true);
  assert.equal(store.listArticles({ tags: "boards" }).articles.some((article) => article.id === "kb-001"), true);
  assert.equal(store.listCategories().includes("Boards"), true);
  assert.equal(new Set(store.listCategories()).size, store.listCategories().length);
});

test("an older version keeps the category and tags it was saved with", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-001");
  assert.ok(current);
  const saved = store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    title: current.title,
    category: "Automations",
    tags: ["after"],
    body: "Edited body.",
  });
  assert.equal(saved.ok, true);
  assert.deepEqual(store.versionFields(current.versionId), { category: current.category, tags: current.tags });
  const next = store.getArticle("kb-001");
  assert.ok(next);
  assert.deepEqual(store.versionFields(next.versionId), { category: "Automations", tags: ["after"] });
});

test("a database from before version fields copies the current category and tags", () => {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-"));
  const path = join(directory, "old.db");
  const sqlite = new Database(path);
  sqlite.exec(`
    CREATE TABLE articles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      tags TEXT NOT NULL,
      url TEXT NOT NULL,
      current_version_id TEXT NOT NULL,
      visit_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE article_versions (
      id TEXT PRIMARY KEY,
      article_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      previous_version_id TEXT,
      user_id INTEGER
    );
    INSERT INTO article_versions (id, article_id, body, created_at) VALUES ('v1', 'kb-001', 'Old body', '2020-01-01T00:00:00.000Z');
    INSERT INTO articles (id, title, category, tags, url, current_version_id)
    VALUES ('kb-001', 'What is a board?', 'Boards', '["boards"]', 'https://help.example/kb-001', 'v1');
  `);
  sqlite.close();
  const store = createArticleStore(path);
  assert.deepEqual(store.versionFields("v1"), { category: "Boards", tags: ["boards"] });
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
  store.insertProductChange({
    id: "CHG-accept",
    source: ChangeSource.Manual,
    title: "Guests",
    changeType: "update",
    plansAffected: "",
    description: "Guests can comment.",
    publishedAt: null,
  });
  assert.equal(store.saveProposals([{
    productChangeId: "CHG-accept",
    articleId: "kb-008",
    title: current.title,
    action: ProposalAction.Update,
    why: "Because.",
    proposedBody: proposed,
    baseVersionId: current.versionId,
  }]), 1);
  const proposalId = store.listReviewProposals({ productChangeId: "CHG-accept" }).proposals[0]?.id;
  assert.ok(proposalId);
  const accepted = store.publishAcceptedProposal({
    proposalId,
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
    proposalId,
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

test("notes on an outdated proposal do not reject it", () => {
  const { store } = seededStore();
  const reviewer = store.createUser("Notes", "admin");
  store.insertProductChange({
    id: "CHG-notes",
    source: ChangeSource.Manual,
    title: "Notes",
    changeType: "update",
    plansAffected: "",
    description: "Save a note.",
    publishedAt: null,
  });
  const current = store.getArticle("kb-001");
  assert.ok(current);
  assert.equal(store.saveProposals([{
    productChangeId: "CHG-notes",
    articleId: "kb-001",
    title: current.title,
    action: ProposalAction.Update,
    why: "Note this.",
    proposedBody: "Proposed text.",
    baseVersionId: current.versionId,
  }]), 1);
  const proposal = store.listReviewProposals({ productChangeId: "CHG-notes" }).proposals[0];
  assert.ok(proposal);
  store.saveManualEdit({
    articleId: "kb-001",
    baseVersionId: current.versionId,
    title: current.title,
    category: current.category,
    tags: current.tags,
    body: "Newer article.",
  });
  assert.equal(store.saveProposalNotes(proposal.id, "Leave this", reviewer.id).ok, true);
  const read = store.getProposal(proposal.id);
  assert.equal(read?.decision, null);
  assert.equal(read?.notes, "Leave this");
  assert.equal(read?.notesUsername, "Notes");
  assert.equal(store.listReviewProposals({ state: [ProposalListState.Outdated] }).proposals.some((item) => item.id === proposal.id), true);
  assert.equal(store.saveProposalNotes(proposal.id, "Still leave this", reviewer.id).ok, true);
  assert.equal(store.getProposal(proposal.id)?.notes, "Still leave this");
  assert.equal(store.getProposal(proposal.id)?.decision, null);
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
  const proposal = store.listReviewProposals({ productChangeId: "CHG-read", openedOnly: true }).proposals[0];
  assert.ok(proposal);
  assert.equal(proposal.articleId, "kb-001");
  assert.equal(proposal.why, "Because.");
  assert.equal(store.listReviewProposals({ title: "Because" }).proposals.some((item) => item.id === proposal.id), true);
  assert.equal(store.listReviewProposals({ title: "What is a board?" }).proposals.some((item) => item.id === proposal.id), false);
  assert.equal(store.listReviewProposals({ articleId: "kb-001" }).proposals.some((item) => item.id === proposal.id), true);
  assert.equal(store.listReviewProposals({ proposalId: proposal.id }).proposals.some((item) => item.id === proposal.id), true);
  assert.equal(store.rejectProposal(proposal.id, "Not now", "Submitted text.").ok, true);
  const read = store.getProposal(proposal.id);
  assert.equal(read?.articleTitle, current.title);
  assert.equal(read?.decision?.outcome, "reject");
  assert.equal(read?.decision?.proposedBody, "Submitted text.");
  const opened = store.listReviewProposals({ openedOnly: true });
  assert.equal(opened.proposals.some((item) => item.id === proposal.id), false);
  const forChange = store.listReviewProposals({ productChangeId: "CHG-read" });
  assert.equal(forChange.proposals.some((item) => item.id === proposal.id && item.outcome === "reject"), true);
  const rejected = store.listReviewProposals({ state: [ReviewOutcome.Reject, ProposalListState.Open] });
  assert.equal(rejected.proposals.some((item) => item.id === proposal.id), true);
  const openOnly = store.listReviewProposals({ state: [ProposalListState.Open] });
  assert.equal(openOnly.proposals.some((item) => item.id === proposal.id), false);
  const updates = store.listReviewProposals({ action: [ProposalAction.Update, ProposalAction.New] });
  assert.equal(updates.proposals.some((item) => item.id === proposal.id), true);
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
  assert.equal(listed.changes[0]?.proposalCount, 0);
  assert.equal(store.proposalCount("CHG-new"), 0);
  assert.equal(listed.changes[1]?.id, "CHG-old");
  const manual = store.listProductChangePage({ source: "manual" });
  assert.deepEqual(manual.changes.map((change) => change.id), ["manual-1"]);
  const queued = store.listProductChangePage({ status: [DraftStatus.Received, DraftStatus.Failed] });
  assert.equal(queued.changes.some((change) => change.id === "manual-1"), true);
  const saved = store.listProductChangePage({ status: [DraftStatus.Proposed] });
  assert.equal(saved.changes.some((change) => change.id === "manual-1"), false);
  const plans = store.listProductChangePage({ plans: "Pro" });
  assert.equal(plans.changes.some((change) => change.id === "CHG-new"), true);
  assert.equal(plans.changes.some((change) => change.id === "CHG-old"), false);
  assert.equal(store.getProductChange("CHG-new")?.plansAffected, "Pro");
});

test("a question with no matching section can be acknowledged and resolved", () => {
  const { store } = seededStore();
  store.recordGap("How do I export a board to stone?", GapKind.Missing);
  store.recordGap("How do I export a board to stone?", GapKind.Missing);
  store.recordGap("Which sentence was not in the article?", GapKind.Missing);
  const open = store.listGaps();
  assert.equal(open.length, 2);
  assert.equal(open.every((gap) => gap.kind === GapKind.Missing), true);
  assert.equal(open.some((gap) => gap.question === "How do I export a board to stone?"), true);
  assert.equal(open.some((gap) => gap.question === "Which sentence was not in the article?"), true);
  const first = open[0]!;
  assert.equal(first.status, GapStatus.Open);
  assert.equal(store.setGapStatus(first.id, GapStatus.Open, GapStatus.Acknowledged).ok, true);
  assert.equal(store.listGaps().find((gap) => gap.id === first.id)?.status, GapStatus.Acknowledged);
  assert.equal(store.setGapStatus(first.id, GapStatus.Open, GapStatus.Resolved).ok, false);
  assert.equal(store.listGaps().find((gap) => gap.id === first.id)?.status, GapStatus.Acknowledged);
  assert.equal(store.setGapStatus(first.id, GapStatus.Acknowledged, GapStatus.Open).ok, true);
  assert.equal(store.listGaps().find((gap) => gap.id === first.id)?.status, GapStatus.Open);
  assert.equal(store.setGapStatus(first.id, GapStatus.Open, GapStatus.Resolved).ok, true);
  assert.equal(store.listGaps().find((gap) => gap.id === first.id)?.status, GapStatus.Resolved);
  assert.equal(store.setGapStatus(first.id, GapStatus.Resolved, GapStatus.Acknowledged).ok, true);
  assert.equal(store.listGaps().find((gap) => gap.id === first.id)?.status, GapStatus.Acknowledged);
});

test("learning save refuses a revision the screen no longer has", () => {
  const { store } = seededStore();
  assert.equal(store.learningRevision(), 0);
  assert.equal(store.saveLearning([], "note", 0).ok, true);
  assert.equal(store.learningRevision(), 1);
  assert.equal(store.learningNote(), "note");
  assert.equal(store.saveLearning([], "later", 0).ok, false);
  assert.equal(store.learningNote(), "note");
  assert.equal(store.learningRevision(), 1);
});

test("a new article is saved and can be found by its text", () => {
  const { store } = seededStore();
  const id = store.createArticle({
    title: "Stone export",
    category: "Boards",
    tags: ["export", "boards"],
    body: "A board can be exported to a stone file from the board menu.",
  });
  const article = store.getArticle(id);
  assert.equal(article?.title, "Stone export");
  assert.deepEqual(article?.tags, ["export", "boards"]);
  assert.equal(store.searchSections("exported to a stone file", 8).some((section) => section.articleId === id), true);
  assert.equal(store.listTags().includes("export"), true);
});

test("an accepted new article keeps a help-center category and url", () => {
  const { store } = seededStore();
  store.insertProductChange({
    id: "CHG-new",
    source: ChangeSource.Manual,
    title: "Slack",
    changeType: "new_feature",
    plansAffected: "",
    description: "Connect Slack.",
    publishedAt: null,
  });
  assert.equal(store.saveProposals([{
    productChangeId: "CHG-new",
    articleId: null,
    title: "Slack integration",
    action: ProposalAction.New,
    why: "The product change adds Slack.",
    proposedBody: "Connect TaskFlow from the Integrations page.",
    baseVersionId: null,
  }]), 1);
  const proposal = store.listReviewProposals({ productChangeId: "CHG-new" }).proposals[0];
  assert.ok(proposal);
  const saved = store.publishNewArticle({
    proposalId: proposal.id,
    title: "Slack integration",
    body: "Connect TaskFlow from the Integrations page.",
    reason: null,
    outcome: ReviewOutcome.Accept,
    proposedBody: "Connect TaskFlow from the Integrations page.",
  });
  assert.equal(saved.ok, true);
  const listed = store.listArticles({ title: "Slack integration" });
  const article = store.getArticle(listed.articles[0]?.id ?? "");
  assert.equal(article?.category, "Integrations");
  assert.match(article?.url ?? "", /^https:\/\/help\.taskflow\.example\/articles\/kb-[0-9a-f]+-slack-integration$/);
});

test("search ignores a section whose version is not current", () => {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-"));
  const path = join(directory, "test.db");
  const store = createArticleStore(path);
  store.seedIfEmpty(loadProvidedArticles(new URL("../../../data/taskflow-kb-articles.json", import.meta.url)));
  const current = store.getArticle("kb-001");
  assert.ok(current);
  const sqlite = new Database(path);
  sqlite.prepare(
    `INSERT INTO sections_fts (section_id, article_id, version_id, heading, text, title, category, tags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run("stale-section", "kb-001", "old-version", "Old", "stone tablet export from an older body", current.title, current.category, "[]");
  sqlite.close();
  assert.equal(store.searchSections("stone tablet export", 8).some((section) => section.articleId === "kb-001"), false);
});

test("a category keeps section search inside that category", () => {
  const { store } = seededStore();
  const query = "Free plan you can create up to 3 boards";
  assert.equal(store.searchSections(query, 8).some((section) => section.articleId === "kb-001"), true);
  assert.equal(store.searchSections(query, 8, "Automations").some((section) => section.articleId === "kb-001"), false);
  assert.equal(store.searchSections(query, 8, "Boards").some((section) => section.articleId === "kb-001"), true);
});

test("an archived article leaves the most visited list", () => {
  const { store } = seededStore();
  store.recordVisits(["kb-030"]);
  const current = store.getArticle("kb-030");
  assert.ok(current);
  const archived = store.saveManualEdit({
    articleId: current.id,
    baseVersionId: current.versionId,
    title: current.title,
    category: current.category,
    tags: current.tags,
    body: archivedArticleBody,
  });
  assert.equal(archived.ok, true);
  assert.equal(store.topVisitedArticles().some((article) => article.id === "kb-030"), false);
  const hidden = store.getArticle("kb-030");
  assert.ok(hidden);
  const restored = store.saveManualEdit({
    articleId: hidden.id,
    baseVersionId: hidden.versionId,
    title: hidden.title,
    category: hidden.category,
    tags: hidden.tags,
    body: current.body,
  });
  assert.equal(restored.ok, true);
  assert.equal(store.topVisitedArticles()[0]?.id, "kb-030");
});

test("a citation counts as one visit and the most visited articles come first", () => {
  const { store } = seededStore();
  const before = store.topVisitedArticles();
  assert.equal(before.length, 10);
  assert.equal(before.some((article) => article.id === "kb-030"), false);
  store.recordVisits(["kb-030", "kb-030"]);
  const ranked = store.topVisitedArticles();
  assert.equal(ranked[0]?.id, "kb-030");
  assert.equal(ranked[0]?.visitCount, 1);
  assert.match(ranked[0]?.url ?? "", /^https:\/\//);
  store.recordVisits(["no-such-article"]);
  assert.equal(store.topVisitedArticles()[0]?.visitCount, 1);
});

test("an archived article leaves search and can be restored from the previous text", () => {
  const { store } = seededStore();
  const current = store.getArticle("kb-001");
  assert.ok(current);
  const archived = store.saveManualEdit({
    articleId: current.id,
    baseVersionId: current.versionId,
    title: current.title,
    category: current.category,
    tags: current.tags,
    body: archivedArticleBody,
  });
  assert.equal(archived.ok, true);
  assert.equal(store.listArticles({ id: "kb-001", live: ["live"] }).total, 0);
  assert.equal(store.listArticles({ id: "kb-001", live: ["archived"] }).articles[0]?.live, false);
  assert.equal(store.listArticles({ id: "kb-001" }).articles[0]?.live, false);
  assert.equal(store.searchSections("Free plan you can create up to 3 boards", 8).some((section) => section.articleId === "kb-001"), false);
  const hidden = store.getArticle("kb-001");
  assert.ok(hidden);
  const restored = store.saveManualEdit({
    articleId: hidden.id,
    baseVersionId: hidden.versionId,
    title: hidden.title,
    category: hidden.category,
    tags: hidden.tags,
    body: current.body,
  });
  assert.equal(restored.ok, true);
  assert.equal(store.listArticles({ id: "kb-001", live: ["live"] }).articles[0]?.live, true);
  assert.equal(store.searchSections("Free plan you can create up to 3 boards", 8).some((section) => section.articleId === "kb-001"), true);
});

test("a username keeps the side of the app it was entered on", () => {
  const { store } = seededStore();
  const ada = store.createUser("Ada", "admin");
  assert.equal(ada.id, 1);
  assert.equal(store.userByUsername("ada")?.id, ada.id);
  assert.equal(store.userByToken(ada.token)?.side, "admin");
  const bo = store.createUser("Bo", "customer");
  assert.equal(bo.id, 2);
  const articleId = store.createArticle({ title: "Guests", category: "Boards", tags: [], body: "Guests can comment.", userId: ada.id });
  assert.equal(store.listVersions(articleId).at(-1)?.username, "Ada");
  store.recordGap("How do guests comment?", GapKind.Missing, bo.id);
  assert.equal(store.listGaps()[0]?.username, "Bo");
  const gap = store.listGaps()[0]!;
  assert.equal(store.setGapStatus(gap.id, GapStatus.Open, GapStatus.Acknowledged, ada.id).ok, true);
  assert.equal(store.listGaps().find((item) => item.id === gap.id)?.statusUsername, "Ada");
  assert.equal(store.setGapStatus(gap.id, GapStatus.Acknowledged, GapStatus.Open, ada.id).ok, true);
  const reopened = store.listGaps().find((item) => item.id === gap.id);
  assert.equal(reopened?.status, GapStatus.Open);
  assert.equal(reopened?.statusUsername, null);
});
