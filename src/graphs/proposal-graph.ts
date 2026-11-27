import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { log } from "../log";
import type { LanguageModel } from "../model/language-model";
import { proposalPrompt, readPlan } from "../proposals/plan";
import { countsFromOutcomes, learningText } from "../proposals/learning";
import type { ArticleStore, ProductChange, RetrievedSection } from "../store/article-store";

const ProposalState = Annotation.Root({
  change: Annotation<ProductChange>,
  sections: Annotation<RetrievedSection[]>({
    reducer: (_left, right) => right,
    default: () => [],
  }),
  saved: Annotation<number>({
    reducer: (_left, right) => right,
    default: () => 0,
  }),
});

export function compileProposalGraph(input: {
  store: ArticleStore;
  model: LanguageModel;
  modelId: string;
  retrievalLimit: number;
}) {
  return new StateGraph(ProposalState)
    .addNode("retrieve", (state) => {
      const sections = input.store.searchSections(`${state.change.title} ${state.change.description}`, input.retrievalLimit);
      log.info({
        changeId: state.change.id,
        sections: sections.length,
        articles: [...new Set(sections.map((section) => section.articleId))],
      }, "proposal sections retrieved");
      return { sections };
    })
    .addNode("draft", async (state) => {
      const articleIds = [...new Set(state.sections.map((section) => section.articleId))];
      const articles = articleIds.flatMap((id) => {
        const article = input.store.getArticle(id);
        return article ? [{ id: article.id, title: article.title, body: article.body }] : [];
      });
      const learning = learningText(
        countsFromOutcomes(input.store.learningOutcomes()),
        input.store.learningOverrides(),
        input.store.learningNote(),
      );
      const prompt = proposalPrompt(state.change, state.sections, articles, learning);
      const text = await input.model.complete({ model: input.modelId, ...prompt });
      const planned = readPlan(text, new Set(articleIds));
      log.info({
        changeId: state.change.id,
        model: input.modelId,
        planned: planned.length,
        actions: planned.map((proposal) => proposal.action),
      }, "proposal plan read");
      const saved = input.store.saveProposals(planned.map((proposal) => ({
        productChangeId: state.change.id,
        articleId: proposal.articleId,
        title: proposal.title,
        action: proposal.action,
        why: proposal.why,
        proposedBody: proposal.body,
        baseVersionId: proposal.articleId ? input.store.getArticle(proposal.articleId)?.versionId ?? null : null,
      })));
      return { saved };
    })
    .addEdge(START, "retrieve")
    .addEdge("retrieve", "draft")
    .addEdge("draft", END)
    .compile();
}
