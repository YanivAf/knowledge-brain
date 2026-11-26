import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { acceptDraft, answerPrompt, type AskResult } from "../answers/check";
import type { LanguageModel } from "../model/language-model";
import type { ArticleStore, RetrievedSection } from "../store/article-store";

const AnswerState = Annotation.Root({
  question: Annotation<string>,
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
      const sections = input.store.searchSections(state.question, input.retrievalLimit);
      if (sections.length === 0) {
        input.store.recordGap(state.question);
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
      if (result.outcome === "gap") {
        input.store.recordGap(state.question);
      }
      return { result };
    })
    .addEdge(START, "retrieve")
    .addEdge("retrieve", "draft")
    .addEdge("draft", END)
    .compile();
}
