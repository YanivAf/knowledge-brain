export type ArticleSummary = {
  id: string;
  title: string;
  category: string;
};

export type ArticleDetail = ArticleSummary & {
  tags: string[];
  url: string;
  versionId: string;
  body: string;
};

export type StoredVersion = {
  id: string;
  createdAt: string;
  previousVersionId: string | null;
};

export type SaveResult =
  | { ok: true; versionId: string }
  | { ok: false; reason: "missing" | "conflict" | "already_decided" };

export type ManualEdit = {
  articleId: string;
  baseVersionId: string;
  body: string;
};

export type AcceptedProposal = {
  proposalId: string;
  articleId: string;
  baseVersionId: string;
  body: string;
  outcome: "accept" | "edit_and_accept";
  reason: string | null;
  proposedBody: string;
};

export interface ArticleStore {
  countArticles(): number;
  listArticles(query?: string): ArticleSummary[];
  getArticle(id: string): ArticleDetail | null;
  listVersions(articleId: string): StoredVersion[];
  saveManualEdit(edit: ManualEdit): SaveResult;
  publishAcceptedProposal(proposal: AcceptedProposal): SaveResult;
}

export type ProvidedArticle = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  url: string;
  body: string;
};
