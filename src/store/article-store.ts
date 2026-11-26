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

export type ProductChange = {
  id: string;
  source: "feed" | "manual";
  title: string;
  changeType: string;
  plansAffected: string;
  description: string;
  publishedAt: string | null;
  status: string;
};

export type ProposalAction = "new" | "update" | "archive";

export type ProposalRecord = {
  id: string;
  productChangeId: string;
  articleId: string | null;
  title: string | null;
  action: ProposalAction;
  why: string;
  proposedBody: string;
  baseVersionId: string | null;
};

export type RetrievedSection = {
  articleId: string;
  title: string;
  url: string;
  versionId: string;
  heading: string;
  text: string;
};

export type ReviewMemory = {
  outcome: string;
  reason: string | null;
  proposedBody: string | null;
  keptBody: string | null;
};

export interface ArticleStore {
  countArticles(): number;
  listArticles(query?: string): ArticleSummary[];
  getArticle(id: string): ArticleDetail | null;
  listVersions(articleId: string): StoredVersion[];
  saveManualEdit(edit: ManualEdit): SaveResult;
  publishAcceptedProposal(proposal: AcceptedProposal): SaveResult;
  searchSections(query: string, limit: number): RetrievedSection[];
  insertProductChange(change: Omit<ProductChange, "status">): boolean;
  listProductChanges(): ProductChange[];
  claimProductChange(id: string): boolean;
  markProductChange(id: string, status: "proposed" | "failed"): void;
  saveProposals(records: Array<Omit<ProposalRecord, "id">>): number;
  listWaitingProposals(): Array<ProposalRecord & { currentVersionId: string | null; currentBody: string | null }>;
  getProposal(id: string): (ProposalRecord & { currentVersionId: string | null; currentBody: string | null }) | null;
  rejectProposal(proposalId: string, reason: string | null, proposedBody: string): SaveResult;
  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: "accept" | "edit_and_accept";
    proposedBody: string;
  }): SaveResult;
  listRecentDecisions(limit: number): ReviewMemory[];
  recordGap(question: string): void;
}

export type ProvidedArticle = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  url: string;
  body: string;
};
