import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { grade, gradeSavedProposal, supportCases, type EvalCase } from "../src/business/answers/eval-grade";
import { draftAnswer } from "../src/business/answers/draft";
import { parseCsv } from "../src/business/changes/csv";
import { proposeStoredChange } from "../src/business/changes/changelog";
import { archivedArticleBody } from "../src/business/proposals/archive.constants";
import { ChangeSource, ChangeType, DraftStatus, LearningSignal, ProposalAction, ReviewOutcome } from "../src/business/terms";
import { readConfig } from "../src/infra/config";
import { getLanguageModel } from "../src/infra/model/get-language-model";
import { createArticleStore, loadProvidedArticles } from "../src/infra/store/sqlite-article-store";
import type { ArticleStore, ProductChange } from "../src/infra/store/article-store.types";

loadEnv();
if (!process.env.KNOWLEDGE_BRAIN_MODE) process.env.KNOWLEDGE_BRAIN_MODE = "admin";

type Answer = {
  outcome: string;
  answer?: string;
  citations?: { articleId: string; quote: string }[];
};

function loadEnv() {
  const text = readFileSync(new URL("../.env", import.meta.url), "utf8");
  for (const line of text.split("\n")) {
    const match = /^(?:export\s+)?([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

function openSeededStore(): { directory: string; store: ArticleStore } {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-eval-"));
  const store = createArticleStore(join(directory, "knowledge-brain.db"));
  store.seedIfEmpty(loadProvidedArticles(new URL("../data/taskflow-kb-articles.json", import.meta.url)));
  const csv = readFileSync(new URL("../data/taskflow-product-changes.csv", import.meta.url), "utf8");
  for (const row of parseCsv(csv)) {
    if (!row.change_id || !row.title || !row.description) continue;
    store.insertProductChange({
      id: row.change_id,
      source: ChangeSource.Feed,
      title: row.title,
      changeType: row.change_type || ChangeType.Update,
      plansAffected: row.plans_affected || "",
      description: row.description,
      publishedAt: row.published_at || null,
    });
  }
  return { directory, store };
}

function replaceBody(store: ArticleStore, articleId: string, body: string) {
  const article = store.getArticle(articleId);
  if (!article) throw new Error(`missing ${articleId}`);
  const saved = store.saveManualEdit({
    articleId,
    baseVersionId: article.versionId,
    title: article.title,
    category: article.category,
    tags: article.tags,
    body,
  });
  if (!saved.ok) throw new Error(`could not edit ${articleId}`);
}

function prepare(store: ArticleStore, item: EvalCase) {
  if (item.name === "Older version") {
    const article = store.getArticle("kb-012");
    if (!article) throw new Error("missing kb-012");
    replaceBody(store, "kb-012", article.body.replace("Boards with more than 5,000 items can't be duplicated with their items.", "").trim());
  }
  if (item.name === "Archived article") {
    replaceBody(store, "kb-011", archivedArticleBody);
  }
}

function transient(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /status 429|status 503|UNAVAILABLE|high demand|quota exceeded/i.test(message);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function draftChange(store: ArticleStore, change: ProductChange): Promise<ProductChange | null> {
  let current = change;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await proposeStoredChange(store, current);
    const next = store.getProductChange(current.id);
    if (!next || next.status !== DraftStatus.Failed || attempt === 3) return next;
    current = next;
    await wait(2000 * attempt);
  }
  return store.getProductChange(change.id);
}

async function acceptGantt(store: ArticleStore): Promise<string | null> {
  const change = store.getProductChange("CHG-003");
  if (!change) return "CHG-003 was not in the seed";
  const before = store.getArticle("kb-019")?.body ?? "";
  await draftChange(store, change);
  const proposal = store.listReviewProposals({ productChangeId: "CHG-003" }).proposals.find((item) => item.articleId === "kb-019");
  if (!proposal) return "no proposal for kb-019";
  const full = store.getProposal(proposal.id);
  if (!full?.articleId || !full.baseVersionId) return "the kb-019 proposal cannot be accepted";
  const body = full.action === ProposalAction.Archive ? archivedArticleBody : full.proposedBody;
  const saved = store.publishAcceptedProposal({
    proposalId: full.id,
    articleId: full.articleId,
    baseVersionId: full.baseVersionId,
    body,
    outcome: ReviewOutcome.Accept,
    reason: null,
    proposedBody: full.proposedBody,
  });
  if (!saved.ok) return "the proposal was not accepted";
  const after = store.getArticle("kb-019")?.body ?? "";
  if (after === before) return "the accepted proposal did not change kb-019";
  return null;
}

async function ask(store: ArticleStore, question: string, category = ""): Promise<Answer> {
  const config = readConfig();
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await draftAnswer({
        store,
        model: getLanguageModel(),
        modelId: config.answerDraftModel,
        retrievalLimit: config.retrievalLimit,
        question,
        category,
        actorId: null,
        allowCategoryWiden: false,
      });
    } catch (error) {
      if (!transient(error) || attempt === 3) throw error;
      await wait(2000 * attempt);
    }
  }
  throw new Error("the model did not answer");
}

function citedArticles(store: ArticleStore, citations: { articleId: string }[]) {
  return new Map(citations.map((citation) => {
    const article = store.getArticle(citation.articleId);
    const olderBodies = article
      ? store.listVersions(article.id)
        .filter((version) => version.id !== article.versionId)
        .map((version) => store.versionBody(version.id))
        .filter((body): body is string => Boolean(body))
      : [];
    return [citation.articleId, article
      ? { body: article.body, olderBodies, category: article.category }
      : { body: "", olderBodies, category: "" }] as const;
  }));
}

async function runQuestions(store: ArticleStore): Promise<number> {
  const cases = supportCases();
  let passed = 0;
  for (const [index, item] of cases.entries()) {
    const label = String(index + 1).padStart(2, " ");
    let error: string | null = null;
    let outcome = "declined";
    let ids = "";
    try {
      if (item.name === "After review") {
        error = await acceptGantt(store);
      }
      if (!error) {
        prepare(store, item);
        const since = new Date().toISOString();
        const result = await ask(store, item.question, item.category);
        const citations = result.citations ?? [];
        ids = [...new Set(citations.map((citation) => citation.articleId))].join(", ");
        outcome = result.outcome === "answer" ? "answered" : "declined";
        const recordedKind = result.outcome === "gap"
          ? store.listGaps().find((gap) => gap.question.trim() === item.question.trim() && gap.createdAt >= since)?.kind ?? null
          : null;
        const latest = store.getArticle("kb-019");
        const archived = item.expect === "accepted-text" && latest?.body === archivedArticleBody;
        const graded = archived
          ? {
            ...item,
            expect: result.outcome === "answer" ? "answer" as const : "decline" as const,
            cite: undefined,
            forbidCite: ["kb-019"],
          }
          : item;
        error = grade({
          item: graded,
          outcome: result.outcome,
          answer: result.answer ?? "",
          citations,
          recordedKind,
          articlesById: citedArticles(store, citations),
        });
      }
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "the question failed";
    }
    if (error) console.log(`fail ${label}  ${item.name} — ${outcome}${ids ? ` — ${ids}` : ""} — ${error}`);
    else {
      passed += 1;
      console.log(`pass ${label}  ${item.name} — ${outcome}${ids ? ` — ${ids}` : ""}`);
    }
    console.log(`       ${item.description}`);
    console.log(`       ${item.question}`);
  }
  console.log(`${passed}/${cases.length}`);
  return passed;
}

async function propose(store: ArticleStore, change: Omit<ProductChange, "status" | "username" | "retryUsername">): Promise<ProductChange | null> {
  store.insertProductChange(change);
  const stored = store.getProductChange(change.id);
  if (!stored) return null;
  return draftChange(store, stored);
}

async function runBonus(): Promise<number> {
  const opened = openSeededStore();
  const checks: Array<{ name: string; run: () => Promise<string | null> }> = [
    {
      name: "Limit correction",
      run: async () => {
        const change = await propose(opened.store, {
          id: "EVAL-LIMIT",
          source: ChangeSource.Manual,
          title: "Standard plan automation limit",
          changeType: ChangeType.Update,
          plansAffected: "Standard",
          description: "The Standard plan monthly automation limit is 1,500 actions, not 250.",
          publishedAt: "2026-11-19",
        });
        if (!change || change.status === DraftStatus.Failed) return "the proposal draft failed";
        const proposals = opened.store.listReviewProposals({ productChangeId: "EVAL-LIMIT" }).proposals;
        const full = proposals.flatMap((item) => {
          const proposal = opened.store.getProposal(item.id);
          return proposal ? [{ action: proposal.action, articleId: proposal.articleId, body: proposal.proposedBody }] : [];
        });
        const graded = [
          ["kb-024", "Triggers and conditions don't count", "1,500"],
          ["kb-024", "Triggers and conditions don't count", "1500"],
          ["kb-030", "Prices are per seat", "1,500"],
          ["kb-030", "Prices are per seat", "1500"],
        ].map(([articleId, keptSentence, fact]) => gradeSavedProposal({
          proposals: full,
          articleId,
          action: ProposalAction.Update,
          bodyIncludes: [fact],
          keptSentence,
        }));
        if (graded.some((result) => result === null)) return null;
        return graded.find((result) => result?.includes("dropped")) ?? "no update contains the Standard limit of 1,500";
      },
    },
    {
      name: "Not a product change",
      run: async () => {
        const change = await propose(opened.store, {
          id: "EVAL-COFFEE",
          source: ChangeSource.Manual,
          title: "Office coffee",
          changeType: ChangeType.Update,
          plansAffected: "",
          description: "The office coffee machine is now decaf.",
          publishedAt: "2026-11-20",
        });
        if (!change || change.status === DraftStatus.Failed) return "the proposal draft failed";
        const created = opened.store.listReviewProposals({ productChangeId: "EVAL-COFFEE" }).proposals.some((item) => item.action === ProposalAction.New && item.articleId === null);
        if (!created) return "expected a new article when the retrieved articles need no change";
        return null;
      },
    },
    {
      name: "Learning keeps the view",
      run: async () => {
        const saved = opened.store.saveLearning(
          [{ changeType: ChangeType.Deprecation, action: ProposalAction.Archive, signal: LearningSignal.DoNotPropose }],
          "Existing boards keep Classic Gantt. New boards cannot add that view.",
          opened.store.learningRevision(),
        );
        if (!saved.ok) return "learning was not saved";
        const change = await propose(opened.store, {
          id: "EVAL-GANTT-KEEP",
          source: ChangeSource.Manual,
          title: "Classic Gantt view retired",
          changeType: ChangeType.Deprecation,
          plansAffected: "Pro;Enterprise",
          description: "Classic Gantt is retired. Dependencies move to Timeline view. New boards cannot add Classic Gantt.",
          publishedAt: "2026-11-20",
        });
        if (!change || change.status === DraftStatus.Failed) return "the proposal draft failed";
        const proposal = opened.store.listReviewProposals({ productChangeId: "EVAL-GANTT-KEEP" }).proposals.find((item) => item.articleId === "kb-019");
        const full = proposal ? opened.store.getProposal(proposal.id) : null;
        if (!full || full.action !== ProposalAction.Update) return "learning did not produce an update of kb-019";
        const body = full.proposedBody.toLowerCase();
        if (!body.includes("dependenc")) return "the update dropped dependencies";
        if (!body.includes("cannot") && !body.includes("new board")) return "the update does not say new boards cannot add the view";
        return null;
      },
    },
    {
      name: "Learning archives the view",
      run: async () => {
        const saved = opened.store.saveLearning(
          [{ changeType: ChangeType.Deprecation, action: ProposalAction.Archive, signal: LearningSignal.Propose }],
          "",
          opened.store.learningRevision(),
        );
        if (!saved.ok) return "learning was not saved";
        const change = await propose(opened.store, {
          id: "EVAL-GANTT-ARCHIVE",
          source: ChangeSource.Manual,
          title: "Classic Gantt view removed",
          changeType: ChangeType.Deprecation,
          plansAffected: "Pro;Enterprise",
          description: "Classic Gantt has been removed. The view no longer exists.",
          publishedAt: "2026-11-21",
        });
        if (!change || change.status === DraftStatus.Failed) return "the proposal draft failed";
        const proposal = opened.store.listReviewProposals({ productChangeId: "EVAL-GANTT-ARCHIVE" }).proposals.find((item) => item.articleId === "kb-019");
        if (!proposal || proposal.action !== ProposalAction.Archive) return "learning did not archive kb-019";
        return null;
      },
    },
  ];
  let passed = 0;
  console.log("");
  try {
    for (const [index, check] of checks.entries()) {
      const label = String(index + 1).padStart(2, " ");
      let error: string | null = null;
      try {
        error = await check.run();
      } catch (caught) {
        error = caught instanceof Error ? caught.message : "the bonus failed";
      }
      if (error) console.log(`fail bonus ${label}  ${check.name} — ${error}`);
      else {
        passed += 1;
        console.log(`pass bonus ${label}  ${check.name}`);
      }
    }
    console.log(`bonus ${passed}/${checks.length}`);
    return passed;
  } finally {
    rmSync(opened.directory, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const opened = openSeededStore();
  try {
    const questions = await runQuestions(opened.store);
    const bonus = await runBonus();
    process.exitCode = questions === supportCases().length && bonus === 4 ? 0 : 1;
  } finally {
    rmSync(opened.directory, { recursive: true, force: true });
  }
}

await main();
