"use server";

import { getArticleStore } from "../infra/store/get-article-store";
import type { ArticleListFilter, ProductChangeListFilter, ProposalListFilter } from "../infra/store/article-store.types";
import { articleListRevision, changeListRevision, customerRevision, gapRevision, proposalListRevision } from "./revisions";

export async function readArticleRevision(id: string): Promise<{ revision: string }> {
  return { revision: getArticleStore().getArticle(id)?.versionId ?? "missing" };
}

export async function readArticleListRevision(filter: ArticleListFilter): Promise<{ revision: string }> {
  return { revision: articleListRevision(getArticleStore().listArticles(filter).articles) };
}

export async function readProposalRevision(id: string): Promise<{ revision: string }> {
  const proposal = getArticleStore().getProposal(id);
  if (!proposal) {
    return { revision: "missing" };
  }
  return { revision: `${proposal.baseVersionId ?? ""}:${proposal.decision ? "1" : "0"}` };
}

export async function readProposalListRevision(filter: ProposalListFilter): Promise<{ revision: string }> {
  return { revision: proposalListRevision(getArticleStore().listReviewProposals(filter).proposals) };
}

export async function readChangeRevision(id: string): Promise<{ revision: string }> {
  return { revision: getArticleStore().getProductChange(id)?.status ?? "missing" };
}

export async function readChangeListRevision(filter: ProductChangeListFilter): Promise<{ revision: string }> {
  return { revision: changeListRevision(getArticleStore().listProductChangePage(filter).changes) };
}

export async function readGapRevisions(scope: string): Promise<{ revision: string }> {
  void scope;
  return { revision: gapRevision(getArticleStore().listGaps()) };
}

export async function readLearningRevision(scope: string): Promise<{ revision: string }> {
  void scope;
  return { revision: String(getArticleStore().learningRevision()) };
}

export async function readCustomerHomeRevision(scope: string): Promise<{ revision: string }> {
  void scope;
  const store = getArticleStore();
  return { revision: customerRevision(store.listCategories(), store.topVisitedArticles()) };
}
