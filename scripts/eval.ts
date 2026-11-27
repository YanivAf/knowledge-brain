import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { buildCases, grade, type CorpusArticle } from "../src/answers/eval-grade.ts";
import { readConfig } from "../src/config.ts";
import { compileAnswerGraph } from "../src/graphs/answer-graph.ts";
import { getLanguageModel } from "../src/runtime/model.ts";
import { getArticleStore } from "../src/store/runtime.ts";
import type { ArticleStore } from "../src/store/article-store.ts";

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

async function copyDatabase(sourcePath: string): Promise<{ directory: string; databasePath: string }> {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-brain-eval-"));
  const databasePath = join(directory, "knowledge-brain.db");
  const source = new Database(sourcePath, { fileMustExist: true });
  try {
    await source.backup(databasePath);
  } finally {
    source.close();
  }
  return { directory, databasePath };
}

function corpus(store: ArticleStore): CorpusArticle[] {
  return store.listArticles().articles.flatMap((summary) => {
    const article = store.getArticle(summary.id);
    if (!article) return [];
    const olderBodies = store.listVersions(article.id)
      .filter((version) => version.id !== article.versionId)
      .map((version) => store.versionBody(version.id))
      .filter((body): body is string => Boolean(body));
    return [{
      id: article.id,
      title: article.title,
      category: article.category,
      tags: article.tags,
      body: article.body,
      olderBodies,
    }];
  });
}

async function main(): Promise<void> {
  const livePath = process.env.DATABASE_PATH;
  if (!livePath) throw new Error("DATABASE_PATH is missing");
  const copy = await copyDatabase(livePath);
  process.env.DATABASE_PATH = copy.databasePath;
  try {
    const store = getArticleStore();
    const config = readConfig();
    const graph = compileAnswerGraph({
      store,
      model: getLanguageModel(),
      modelId: config.answerDraftModel,
      retrievalLimit: config.retrievalLimit,
    });
    const ask = async (question: string, category?: string): Promise<Answer> => {
      const state = await graph.invoke({
        question,
        category: category ?? "",
        sections: [],
        result: null,
      });
      return state.result ?? { outcome: "gap" };
    };
    const cases = buildCases(corpus(store), config.questionMaxChars, `kbx${randomBytes(4).toString("hex")}`);
    let passed = 0;
    for (const [index, item] of cases.entries()) {
      const label = String(index + 1).padStart(2, " ");
      try {
        const since = new Date().toISOString();
        const sectionsFound = store.searchSections(item.question, config.retrievalLimit, item.category).length > 0;
        const result = await ask(item.question, item.category);
        const citations = result.citations ?? [];
        const articlesById = new Map(citations.map((citation) => {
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
        const recordedKind = result.outcome === "gap"
          ? store.listGaps().find((gap) => gap.question.trim() === item.question.trim() && gap.createdAt >= since)?.kind ?? null
          : null;
        const error = grade({
          item,
          outcome: result.outcome,
          answer: result.answer ?? "",
          citations,
          sectionsFound,
          recordedKind,
          articlesById,
        });
        if (error) console.log(`fail ${label}  ${item.name} — ${error}`);
        else {
          passed += 1;
          console.log(`pass ${label}  ${item.name}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "the question failed";
        console.log(`fail ${label}  ${item.name} — ${message}`);
      }
      console.log(`       ${item.description}`);
      console.log(`       ${item.question}`);
    }
    console.log(`${passed}/${cases.length}`);
    process.exitCode = passed === cases.length ? 0 : 1;
  } finally {
    rmSync(copy.directory, { recursive: true, force: true });
  }
}

await main();
