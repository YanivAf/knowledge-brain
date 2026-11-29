import { z } from "zod";
import { parseModelJson } from "../../infra/model/language-model";
import type { ProductChange, RetrievedSection } from "../../infra/store/article-store.types";
import { ProposalAction } from "../terms";
import { changeTypeLabel } from "./change-status";

const planSchema = z.object({
  proposals: z.array(z.object({
    action: z.nativeEnum(ProposalAction),
    articleId: z.string().nullable(),
    title: z.string(),
    why: z.string(),
    body: z.string(),
  })),
});

export type PlannedProposal = {
  action: ProposalAction;
  articleId: string | null;
  title: string;
  why: string;
  body: string;
};

export function proposalPrompt(
  change: ProductChange,
  sections: RetrievedSection[],
  articles: Array<{ id: string; title: string; body: string }>,
  learning: string,
): { system: string; user: string } {
  return {
    system: [
      "Propose knowledge-base changes for one TaskFlow product change.",
      "Return JSON: {\"proposals\": [{\"action\": \"new\"|\"update\"|\"archive\", \"articleId\": string|null, \"title\": string, \"why\": string, \"body\": string}]}.",
      "update and archive must use an articleId from the articles below. new has a null articleId and a full article body.",
      "An update body is the full next article, not a fragment.",
      "archive means the article is no longer true. Its body may be empty.",
      "Each why names the product change.",
      "If none of the articles below need a change, return one new proposal for this product change. Do not return an empty proposals list.",
    ].join(" "),
    user: [
      `Product change ${change.id}: ${change.title}`,
      `Change type: ${changeTypeLabel(change.changeType)}`,
      change.description,
      learning,
      "Matching sections:",
      sections.map((section) => `${section.articleId} ${section.heading}: ${section.text}`).join("\n"),
      "Full articles:",
      articles.map((article) => `# ${article.id} ${article.title}\n${article.body}`).join("\n\n"),
    ].join("\n\n"),
  };
}

export function readPlan(
  modelText: string,
  knownArticleIds: Set<string>,
): PlannedProposal[] {
  const parsed = planSchema.parse(parseModelJson(modelText));
  return parsed.proposals.flatMap((proposal): PlannedProposal[] => {
    if (proposal.action === ProposalAction.New) {
      if (proposal.title.trim().length === 0 || proposal.body.trim().length === 0 || proposal.why.trim().length === 0) {
        return [];
      }
      return [{
        action: ProposalAction.New,
        articleId: null,
        title: proposal.title.trim(),
        why: proposal.why.trim(),
        body: proposal.body.trim(),
      }];
    }
    if (!proposal.articleId || !knownArticleIds.has(proposal.articleId) || proposal.why.trim().length === 0) {
      return [];
    }
    return [{
      action: proposal.action,
      articleId: proposal.articleId,
      title: proposal.title.trim(),
      why: proposal.why.trim(),
      body: proposal.action === ProposalAction.Archive ? "" : proposal.body.trim(),
    }];
  });
}
