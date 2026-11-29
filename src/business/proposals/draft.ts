import { logger } from "../../infra/log";
import type { LanguageModel } from "../../infra/model/language-model";
import { proposalPrompt, readPlan } from "./plan";
import { countsFromOutcomes, learningText } from "./learning";
import type { ArticleStore, ProductChange } from "../../infra/store/article-store.types";

const log = logger("src/business/proposals/draft.ts");

export async function draftProposals(input: {
  store: ArticleStore;
  model: LanguageModel;
  modelId: string;
  retrievalLimit: number;
  change: ProductChange;
}): Promise<number> {
  const sections = input.store.searchSections(`${input.change.title} ${input.change.description}`, input.retrievalLimit);
  log.info({
    changeId: input.change.id,
    sections: sections.length,
    articles: [...new Set(sections.map((section) => section.articleId))],
  }, "proposal sections retrieved");
  const articleIds = [...new Set(sections.map((section) => section.articleId))];
  const articles = articleIds.flatMap((id) => {
    const article = input.store.getArticle(id);
    return article ? [{ id: article.id, title: article.title, body: article.body }] : [];
  });
  const learning = learningText(
    countsFromOutcomes(input.store.learningOutcomes()),
    input.store.learningOverrides(),
    input.store.learningNote(),
  );
  const prompt = proposalPrompt(input.change, sections, articles, learning);
  const text = await input.model.complete({ model: input.modelId, ...prompt });
  const planned = readPlan(text, new Set(articleIds));
  log.info({
    changeId: input.change.id,
    model: input.modelId,
    planned: planned.length,
    actions: planned.map((proposal) => proposal.action),
  }, "proposal plan read");
  return input.store.saveProposals(planned.map((proposal) => ({
    productChangeId: input.change.id,
    articleId: proposal.articleId,
    title: proposal.title,
    action: proposal.action,
    why: proposal.why,
    proposedBody: proposal.body,
    baseVersionId: proposal.articleId ? input.store.getArticle(proposal.articleId)?.versionId ?? null : null,
  })));
}
