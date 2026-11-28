import { acceptDraft, answerPrompt, type AskResult } from "./check";
import { asksForMissingDetail, gapIsInformative } from "./gap";
import { log } from "../../infra/log";
import type { LanguageModel } from "../../infra/model/language-model";
import type { ArticleStore } from "../../infra/store/article-store.types";
import { GapKind } from "../terms";

export async function draftAnswer(input: {
  store: ArticleStore;
  model: LanguageModel;
  modelId: string;
  retrievalLimit: number;
  question: string;
  category: string;
  actorId: number | null;
}): Promise<AskResult> {
  const sections = input.store.searchSections(input.question, input.retrievalLimit, input.category);
  log.info({
    question: input.question,
    articles: [...new Set(sections.map((section) => section.articleId))],
  }, "sections retrieved");
  if (sections.length === 0) {
    if (asksForMissingDetail(input.question, sections.length)) {
      log.info({ question: input.question, outcome: "gap", recorded: false, actorId: input.actorId }, "answer ready");
      return { outcome: "gap", detail: true };
    }
    const recorded = gapIsInformative(input.question);
    if (recorded) {
      input.store.recordGap(input.question, GapKind.Missing, input.actorId ?? undefined);
    }
    log.info({ question: input.question, outcome: "gap", recorded, actorId: input.actorId }, "answer ready");
    return { outcome: "gap" };
  }
  const prompt = answerPrompt(input.question, sections);
  const text = await input.model.complete({ model: input.modelId, ...prompt });
  const result = acceptDraft(text, sections);
  log.info({
    question: input.question,
    outcome: result.outcome,
    actorId: input.actorId,
    articles: result.outcome === "answer" ? result.citations.map((citation) => citation.articleId) : [],
  }, "answer ready");
  if (result.outcome === "gap" && gapIsInformative(input.question)) {
    input.store.recordGap(input.question, GapKind.Missing, input.actorId ?? undefined);
  }
  if (result.outcome === "answer") {
    input.store.recordVisits(result.citations.map((citation) => citation.articleId));
  }
  return result;
}
