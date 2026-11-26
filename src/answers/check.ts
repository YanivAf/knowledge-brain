import { z } from "zod";
import { log } from "../log";
import { parseModelJson } from "../model/language-model";
import type { RetrievedSection } from "../store/article-store";

const draftSchema = z.object({
  supported: z.boolean(),
  answer: z.string(),
  citations: z.array(z.object({
    articleId: z.string(),
    quote: z.string(),
  })),
});

export type Citation = {
  articleId: string;
  title: string;
  url: string;
  quote: string;
};

export type AskResult =
  | { outcome: "answer"; answer: string; citations: Citation[] }
  | { outcome: "gap" };

export function acceptDraft(modelText: string, sections: RetrievedSection[]): AskResult {
  let parsed: z.infer<typeof draftSchema>;
  try {
    parsed = draftSchema.parse(parseModelJson(modelText));
  } catch {
    return { outcome: "gap" };
  }
  if (!parsed.supported || parsed.citations.length === 0 || parsed.answer.trim().length === 0) {
    return { outcome: "gap" };
  }
  const byArticle = new Map<string, { title: string; url: string; text: string }>();
  for (const section of sections) {
    const current = byArticle.get(section.articleId);
    const text = current ? `${current.text}\n${section.text}` : section.text;
    byArticle.set(section.articleId, { title: section.title, url: section.url, text });
  }
  const citations: Citation[] = [];
  const dropped: Array<{ articleId: string; reason: string; quote: string }> = [];
  for (const citation of parsed.citations) {
    const article = byArticle.get(citation.articleId);
    const quote = citation.quote.trim();
    const reason = !article
      ? "article was not retrieved"
      : quote.length < 8
        ? "quote is shorter than 8 characters"
        : !quoteIsIn(quote, article.text)
          ? "quote is not in the retrieved section"
          : null;
    if (reason || !article) {
      dropped.push({ articleId: citation.articleId, reason: reason ?? "article was not retrieved", quote: quote.slice(0, 160) });
      continue;
    }
    citations.push({ articleId: citation.articleId, title: article.title, url: article.url, quote });
  }
  log.info({
    kept: citations.map((citation) => citation.articleId),
    dropped,
  }, "citations checked");
  if (citations.length === 0) {
    return { outcome: "gap" };
  }
  return { outcome: "answer", answer: parsed.answer.trim(), citations };
}

export function quoteIsIn(quote: string, text: string): boolean {
  return comparable(text).includes(comparable(quote));
}

function comparable(text: string): string {
  return text
    .toLowerCase()
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function answerPrompt(question: string, sections: RetrievedSection[]): { system: string; user: string } {
  const packed = sections.map((section) => (
    `article ${section.articleId}\ntitle: ${section.title}\nurl: ${section.url}\nheading: ${section.heading}\n${section.text}`
  )).join("\n\n");
  return {
    system: [
      "Answer a TaskFlow support question using only the sections below.",
      "Return JSON: {\"supported\": boolean, \"answer\": string, \"citations\": [{\"articleId\": string, \"quote\": string}]}.",
      "Each quote must be copied verbatim from one section.",
      "If the sections do not contain the answer, set supported to false, answer to an empty string, and citations to an empty list.",
      "Do not use any other knowledge.",
    ].join(" "),
    user: `Question: ${question}\n\nSections:\n${packed}`,
  };
}
