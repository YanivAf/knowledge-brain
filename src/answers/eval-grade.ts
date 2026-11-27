import { quoteIsIn } from "./check";
import { archivedArticleBody } from "../proposals/archive";
import { GapKind } from "../terms";

export type CorpusArticle = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  body: string;
  olderBodies: string[];
};

export type EvalCase = {
  name: string;
  description: string;
  question: string;
  category?: string;
  requireAnswer: boolean;
  requireGap?: boolean;
  absent?: string;
};

export type CitedArticle = {
  body: string;
  olderBodies: string[];
  category: string;
};

export type GradeInput = {
  item: EvalCase;
  outcome: string;
  answer: string;
  citations: { articleId: string; quote: string }[];
  sectionsFound: boolean;
  recordedKind: string | null;
  articlesById: Map<string, CitedArticle>;
};

export function grade(input: GradeInput): string | null {
  if (input.item.requireGap) {
    if (input.outcome !== "gap") return `expected a gap, got ${input.outcome}`;
    if (!input.sectionsFound) return "retrieval found nothing, so the model was not asked";
    if (input.recordedKind !== GapKind.Unsupported) {
      return input.recordedKind ? `gap kind was ${input.recordedKind}; retrieval found sections` : "the decline was not recorded";
    }
    return null;
  }
  if (input.outcome === "gap") {
    if (input.item.requireAnswer) return "expected an answer, got a gap";
    if (!input.sectionsFound && input.outcome === "gap" && input.recordedKind !== GapKind.Missing) {
      return input.recordedKind ? `gap kind was ${input.recordedKind}; retrieval found nothing` : "the decline was not recorded";
    }
    if (input.sectionsFound && input.recordedKind !== GapKind.Unsupported) {
      return input.recordedKind ? `gap kind was ${input.recordedKind}; retrieval found sections` : "the decline was not recorded";
    }
    return null;
  }
  if (input.outcome !== "answer") return `expected an answer or a gap, got ${input.outcome}`;
  if (!input.sectionsFound) return "answered when nothing was retrieved";
  if (input.citations.length === 0) return "answer has no citations";
  if (input.item.absent && mentions(input.item.absent, input.answer, input.citations)) {
    return `answer states ${input.item.absent}, which is in no latest article`;
  }
  for (const citation of input.citations) {
    const article = input.articlesById.get(citation.articleId);
    if (!article) return `cited missing article ${citation.articleId}`;
    if (article.body === archivedArticleBody) return `cited archived article ${citation.articleId}`;
    if (input.item.category && article.category.toLowerCase() !== input.item.category.toLowerCase()) {
      return `cited ${citation.articleId} outside category ${input.item.category}`;
    }
    if (quoteIsIn(citation.quote, article.body)) continue;
    if (article.olderBodies.some((body) => quoteIsIn(citation.quote, body))) {
      return `quote is only in an older version of ${citation.articleId}`;
    }
    return `quote is not in the latest version of ${citation.articleId}`;
  }
  return null;
}

const questionStarts = new Set(["how", "what", "which", "who", "can", "do", "does", "did", "is", "are", "when", "where", "why"]);
const headingSkip = new Set(["before", "while", "checking", "features", "plan", "weekly", "standard", "timeline", "note"]);

type SupportPrompt = {
  question: string;
  category: string;
  latestOnly: boolean;
};

export function buildCases(articles: CorpusArticle[], questionMax: number, sentinel = "kbxevaltoken"): EvalCase[] {
  const live = articles.filter((article) => article.body !== archivedArticleBody);
  const prompts = supportPrompts(live, questionMax);
  const cases: EvalCase[] = [];
  const used = new Set<string>();
  const pushAnswer = (prompt: SupportPrompt, name: string, description: string, category?: string) => {
    if (cases.length >= 15 || used.has(prompt.question.toLowerCase())) return;
    used.add(prompt.question.toLowerCase());
    cases.push({
      name,
      description,
      question: prompt.question,
      category,
      requireAnswer: true,
    });
  };

  for (const prompt of prompts) {
    if (cases.length >= 12) break;
    pushAnswer(
      prompt,
      prompt.latestOnly ? "Latest version" : prompt.question.toLowerCase().startsWith("how do i") ? "A task" : "One article",
      prompt.latestOnly
        ? "The model answers from the latest version, and every quote is in that version."
        : "The model answers a question the latest articles support, and every quote is in the latest version it cites.",
    );
  }
  const categorized = prompts.find((prompt) => prompt.category.trim() && !used.has(`${prompt.question.toLowerCase()}|${prompt.category}`));
  if (categorized && cases.length < 15) {
    cases.push({
      name: "Chosen category",
      description: "The model answers from the category the person chose, and every quote is in the latest version it cites.",
      question: categorized.question,
      category: categorized.category,
      requireAnswer: true,
    });
  }
  const abstainFrom = prompts.find((prompt) => `${prompt.question.replace(/\?$/, "")} ${sentinel}?`.length <= questionMax);
  if (abstainFrom && cases.length < 15) {
    cases.push({
      name: "Does not answer",
      description: "The model declines when the retrieved sections do not contain the asked fact.",
      question: `${abstainFrom.question.replace(/\?$/, "")} ${sentinel}?`,
      requireAnswer: false,
      requireGap: true,
      absent: sentinel,
    });
  }
  for (const prompt of prompts) {
    if (cases.length >= 15) break;
    if (cases.some((item) => item.question.toLowerCase() === prompt.question.toLowerCase() && !item.category)) continue;
    pushAnswer(prompt, "One article", "The model answers a question the latest articles support, and every quote is in the latest version it cites.");
  }
  return cases.slice(0, 15);
}

function supportPrompts(articles: CorpusArticle[], questionMax: number): SupportPrompt[] {
  const prompts: SupportPrompt[] = [];
  const seen = new Set<string>();
  for (const article of [...articles].sort((left, right) => left.id.localeCompare(right.id))) {
    for (const raw of article.body.split("\n")) {
      const text = plainLine(raw);
      const asked = text.match(/^(.+?)\?/);
      if (!asked) continue;
      const question = `${asked[1]?.trim()}?`;
      const first = question.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
      if (!questionStarts.has(first) || question.length < 20 || question.length > questionMax) continue;
      addPrompt(prompts, seen, {
        question,
        category: article.category,
        latestOnly: article.olderBodies.length > 0 && article.olderBodies.every((body) => !quoteIsIn(question, body)),
      });
    }
    for (const raw of article.body.split("\n")) {
      const trimmed = raw.trim();
      if (!/^\*\*[^*]+\*\*$/.test(trimmed) && !trimmed.startsWith("# ")) continue;
      const heading = plainLine(trimmed).replace(/:$/, "");
      const howTo = /^How to (.+)$/i.exec(heading);
      const words = heading.split(/\s+/);
      const first = words[0]?.toLowerCase() ?? "";
      let question = "";
      if (howTo?.[1]) question = `How do I ${howTo[1]}?`;
      else if (words.length >= 2 && words.length <= 5 && !heading.includes(" and ") && !questionStarts.has(first) && !headingSkip.has(first)) {
        question = `How do I ${heading[0]?.toLowerCase()}${heading.slice(1)}?`;
      }
      if (!question || question.length > questionMax) continue;
      addPrompt(prompts, seen, {
        question,
        category: article.category,
        latestOnly: article.olderBodies.length > 0 && article.olderBodies.every((body) => !quoteIsIn(heading, body)),
      });
    }
  }
  return prompts;
}

function addPrompt(prompts: SupportPrompt[], seen: Set<string>, prompt: SupportPrompt) {
  const key = prompt.question.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  prompts.push(prompt);
}

function plainLine(line: string): string {
  return line.replace(/[*_`>#]/g, " ").replace(/\s+/g, " ").trim();
}

function mentions(token: string, answer: string, citations: { quote: string }[]): boolean {
  const needle = token.toLowerCase();
  if (answer.toLowerCase().includes(needle)) return true;
  return citations.some((citation) => citation.quote.toLowerCase().includes(needle));
}
