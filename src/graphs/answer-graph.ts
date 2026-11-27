import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { acceptDraft, answerPrompt, type AskResult } from "../answers/check";
import { gapIsInformative } from "../answers/gap";
import { log } from "../log";
import type { LanguageModel } from "../model/language-model";
import type { ArticleStore, RetrievedSection } from "../store/article-store";
import { GapKind } from "../terms";

const AnswerState = Annotation.Root({
  question: Annotation<string>,
  category: Annotation<string>({
    reducer: (_left, right) => right,
    default: () => "",
  }),
  actorId: Annotation<number | null>({
    reducer: (_left, right) => right,
    default: () => null,
  }),
  sections: Annotation<RetrievedSection[]>({
    reducer: (_left, right) => right,
    default: () => [],
  }),
  result: Annotation<AskResult | null>({
    reducer: (_left, right) => right,
    default: () => null,
  }),
});

export function compileAnswerGraph(input: {
  store: ArticleStore;
  model: LanguageModel;
  modelId: string;
  retrievalLimit: number;
}) {
  return new StateGraph(AnswerState)
    .addNode("retrieve", (state) => {
      const sections = input.store.searchSections(state.question, input.retrievalLimit, state.category);
      log.info({
        question: state.question,
        articles: [...new Set(sections.map((section) => section.articleId))],
      }, "sections retrieved");
      if (sections.length === 0) {
        const recorded = gapIsInformative(state.question);
        if (recorded) {
          input.store.recordGap(state.question, GapKind.Missing, state.actorId ?? undefined);
        }
        log.info({ question: state.question, outcome: "gap", recorded, actorId: state.actorId }, "answer ready");
        return { sections, result: { outcome: "gap" as const } };
      }
      return { sections, result: null };
    })
    .addNode("draft", async (state) => {
      if (state.result?.outcome === "gap") {
        return {};
      }
      const prompt = answerPrompt(state.question, state.sections);
      const text = await input.model.complete({ model: input.modelId, ...prompt });
      const result = acceptDraft(text, state.sections);
      log.info({
        question: state.question,
        outcome: result.outcome,
        actorId: state.actorId,
        articles: result.outcome === "answer" ? result.citations.map((citation) => citation.articleId) : [],
      }, "answer ready");
      if (result.outcome === "gap" && gapIsInformative(state.question)) {
        input.store.recordGap(state.question, GapKind.Missing, state.actorId ?? undefined);
      }
      if (result.outcome === "answer") {
        input.store.recordVisits(result.citations.map((citation) => citation.articleId));
      }
      return { result };
    })
    .addEdge(START, "retrieve")
    .addEdge("retrieve", "draft")
    .addEdge("draft", END)
    .compile();
}
