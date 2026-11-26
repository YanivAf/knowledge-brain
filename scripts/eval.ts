import { readFileSync } from "node:fs";
import { quoteIsIn } from "../src/answers/check.ts";
import { log } from "../src/log.ts";

type Citation = { articleId: string; quote: string };
type AskResult =
  | { outcome: "answer"; answer: string; citations: Citation[] }
  | { outcome: "gap" }
  | { outcome: "error"; error: string; message?: string };

type Question = {
  name: string;
  question: string;
  expect: "answer" | "gap";
  articleIds?: string[];
  quoteIncludes?: string;
};

const questions: Question[] = [
  {
    name: "One article",
    question: "How long does a deleted board stay in the trash?",
    expect: "answer",
    articleIds: ["kb-010"],
    quoteIncludes: "30 days",
  },
  {
    name: "Several articles",
    question: "Do automations and integrations share one monthly action limit, and what is the Pro plan limit?",
    expect: "answer",
    articleIds: ["kb-024", "kb-028"],
    quoteIncludes: "25,000",
  },
  {
    name: "A plan limit",
    question: "How many automation actions does the Standard plan include per month?",
    expect: "answer",
    articleIds: ["kb-024"],
    quoteIncludes: "250",
  },
  {
    name: "Guest articles disagree",
    question: "Can a guest edit items on a shareable board?",
    expect: "answer",
    articleIds: ["kb-008", "kb-009"],
  },
  {
    name: "The articles cannot answer",
    question: "What is TaskFlow's billing phone number?",
    expect: "gap",
  },
  {
    name: "The articles must answer",
    question: "Which plans include automations?",
    expect: "answer",
    articleIds: ["kb-027"],
    quoteIncludes: "Standard",
  },
  {
    name: "Classic Gantt export",
    question: "Can Classic Gantt export the chart as a PDF?",
    expect: "answer",
    articleIds: ["kb-019"],
    quoteIncludes: "PDF",
  },
  {
    name: "Where dependencies are set",
    question: "Where can dependencies between items be set?",
    expect: "answer",
    articleIds: ["kb-020"],
    quoteIncludes: "Classic Gantt",
  },
  {
    name: "Automation run history",
    question: "Does TaskFlow keep a history of automation runs?",
    expect: "answer",
    articleIds: ["kb-026"],
    quoteIncludes: "doesn't keep a history",
  },
  {
    name: "Guest price",
    question: "Do guests count toward paid seats?",
    expect: "answer",
    articleIds: ["kb-008"],
    quoteIncludes: "don't count toward your paid seats",
  },
  {
    name: "View only permission",
    question: "Which plans include the view only board permission?",
    expect: "answer",
    articleIds: ["kb-007"],
    quoteIncludes: "Pro and Enterprise",
  },
  {
    name: "Reaching the automation limit",
    question: "What happens to automations when the monthly action limit is used up?",
    expect: "answer",
    articleIds: ["kb-025"],
    quoteIncludes: "pause",
  },
  {
    name: "Custom templates",
    question: "Which plans can save a board as a custom template?",
    expect: "answer",
    articleIds: ["kb-011"],
    quoteIncludes: "Pro and Enterprise",
  },
  {
    name: "Who can create automations",
    question: "Can a guest create an automation?",
    expect: "answer",
    articleIds: ["kb-022"],
    quoteIncludes: "Guests can't",
  },
  {
    name: "Who can archive a board",
    question: "Who can archive or delete a board?",
    expect: "answer",
    articleIds: ["kb-010"],
    quoteIncludes: "board owners and account admins",
  },
];

const limitQuestion = questions[2];

function loadEnv(): void {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index);
    if (process.env[key] === undefined) {
      process.env[key] = trimmed.slice(index + 1);
    }
  }
  process.env.KNOWLEDGE_BRAIN_MODE ??= "admin";
}

async function ask(question: string): Promise<AskResult> {
  try {
    const response = await fetch(process.env.EVAL_URL ?? "http://127.0.0.1:3000/questions", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(60_000),
    });
    const text = await response.text();
    return JSON.parse(text) as AskResult;
  } catch (error) {
    return { outcome: "error", error: "model", message: error instanceof Error ? error.message : "The ask request failed." };
  }
}

function articleBody(store: { getArticle(id: string): { body: string } | null }, provided: Map<string, string>, id: string): string {
  return store.getArticle(id)?.body ?? provided.get(id) ?? "";
}

function judge(question: Question, result: AskResult, store: { getArticle(id: string): { body: string } | null }, provided: Map<string, string>): string | null {
  if (question.expect === "gap") {
    return result.outcome === "gap" ? null : `expected a gap, got ${result.outcome}`;
  }
  if (result.outcome !== "answer") {
    const detail = result.outcome === "error" ? result.message ?? result.error : result.outcome;
    log.warn({ name: question.name, outcome: result.outcome, detail }, "eval expected an answer");
    return `expected an answer, got ${detail}`;
  }
  const cited = new Set(result.citations.map((citation) => citation.articleId));
  for (const id of question.articleIds ?? []) {
    if (!cited.has(id)) {
      log.warn({
        name: question.name,
        missing: id,
        expected: question.articleIds ?? [],
        cited: [...cited],
      }, "eval missed an article");
      return `did not cite ${id}`;
    }
  }
  for (const citation of result.citations) {
    const body = articleBody(store, provided, citation.articleId);
    if (!body.includes(citation.quote)) {
      log.warn({
        name: question.name,
        articleId: citation.articleId,
        quote: citation.quote.slice(0, 160),
        normalizedMatch: quoteIsIn(citation.quote, body),
      }, "eval quote is not an exact substring");
      return `quote is not in ${citation.articleId}`;
    }
  }
  if (question.quoteIncludes && !result.citations.some((citation) => citation.quote.includes(question.quoteIncludes ?? ""))) {
    return `no quote includes "${question.quoteIncludes}"`;
  }
  return null;
}

async function acceptStandardCorrection(store: {
  listWaitingProposals(): Array<{ id: string; productChangeId: string; title: string; proposedBody: string; action: string }>;
  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: "accept";
    proposedBody: string;
  }): { ok: boolean; reason?: string };
}): Promise<string | null> {
  const proposal = store.listWaitingProposals().find((item) => item.productChangeId === "CHG-004" && item.proposedBody.includes("1,500"));
  if (!proposal) {
    return "CHG-004 is not waiting with a 1,500 limit";
  }
  const saved = store.publishNewArticle({
    proposalId: proposal.id,
    title: proposal.title,
    body: proposal.proposedBody,
    reason: "Evaluation accepted the corrected Standard limit.",
    outcome: "accept",
    proposedBody: proposal.proposedBody,
  });
  return saved.ok ? null : saved.reason ?? "accept failed";
}

async function main(): Promise<void> {
  loadEnv();
  const { getArticleStore } = await import("../src/store/runtime.ts");
  const store = getArticleStore();
  const provided = new Map<string, string>();
  const articles = JSON.parse(readFileSync("data/taskflow-kb-articles.json", "utf8")) as Array<{ id: string; body: string }>;
  for (const article of articles) {
    provided.set(article.id, article.body);
  }

  const correctionWaiting = store.listWaitingProposals().some((proposal) => (
    proposal.productChangeId === "CHG-004" && proposal.proposedBody.includes("1,500")
  ));
  if (!correctionWaiting) {
    questions[2] = { ...limitQuestion, articleIds: [], quoteIncludes: "1,500" };
  }

  const failures = new Set<string>();
  for (const [index, question] of questions.entries()) {
    const reason = judge(question, await ask(question.question), store, provided);
    const mark = reason ? "fail" : "pass";
    if (reason) {
      failures.add(question.name);
    }
    console.log(`${mark}  ${index + 1}  ${question.name}${reason ? ` — ${reason}` : ""}`);
  }

  if (correctionWaiting) {
    const acceptReason = await acceptStandardCorrection(store);
    const after = acceptReason
      ? acceptReason
      : judge(
        { ...limitQuestion, articleIds: [], quoteIncludes: "1,500" },
        await ask(limitQuestion.question),
        store,
        provided,
      );
    const afterMark = after ? "fail" : "pass";
    if (after) {
      failures.add(limitQuestion.name);
    }
    console.log(`${afterMark}  3  ${limitQuestion.name} after accept${after ? ` — ${after}` : ""}`);
  }
  console.log(`${questions.length - failures.size}/${questions.length} passed`);
  if (failures.size > 0) {
    process.exitCode = 1;
  }
}

await main();
