import type { ChangeSource, DraftStatus, ProposalAction, ReviewOutcome } from "../terms";

export type { ChangeSource, DraftStatus, ProposalAction, ReviewOutcome } from "../terms";

export type ArticleSummary = {
  id: string;
  title: string;
  category: string;
};

export type ArticleListFilter = {
  id?: string;
  title?: string;
  category?: string;
};

export type ArticleList = {
  articles: ArticleSummary[];
  total: number;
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
  title: string;
  category: string;
  tags: string[];
  body: string;
};

export type AcceptedProposal = {
  proposalId: string;
  articleId: string;
  baseVersionId: string;
  body: string;
  outcome: ReviewOutcome.Accept | ReviewOutcome.EditAndAccept;
  reason: string | null;
  proposedBody: string;
};

export type ProductChange = {
  id: string;
  source: ChangeSource;
  title: string;
  changeType: string;
  plansAffected: string;
  description: string;
  publishedAt: string | null;
  status: DraftStatus;
};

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

export type ProposalDecision = {
  outcome: ReviewOutcome;
  reason: string | null;
  keptBody: string | null;
  proposedBody: string | null;
};

export type ReviewedProposal = ProposalRecord & {
  currentVersionId: string | null;
  currentBody: string | null;
  decision: ProposalDecision | null;
};

export type ProposalSummary = {
  id: string;
  productChangeId: string;
  articleId: string | null;
  title: string | null;
  action: ProposalAction;
  baseVersionId: string | null;
  currentVersionId: string | null;
  outcome: ReviewOutcome | null;
};

export type ProductChangeListFilter = {
  id?: string;
  title?: string;
  publishedAt?: string;
  plans?: string;
  source?: string;
};

export type ProductChangeList = {
  changes: ProductChange[];
  total: number;
};

export type ProposalListFilter = {
  title?: string;
  action?: string;
  productChangeId?: string;
  state?: string;
  openedOnly?: boolean;
};

export type ProposalList = {
  proposals: ProposalSummary[];
  total: number;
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
  listCategories(): string[];
  listArticles(filter?: ArticleListFilter): ArticleList;
  getArticle(id: string): ArticleDetail | null;
  listVersions(articleId: string): StoredVersion[];
  versionBody(versionId: string): string | null;
  articleIdForVersion(versionId: string): string | null;
  publishedVersionId(baseVersionId: string | null, body: string): string | null;
  saveManualEdit(edit: ManualEdit): SaveResult;
  publishAcceptedProposal(proposal: AcceptedProposal): SaveResult;
  searchSections(query: string, limit: number): RetrievedSection[];
  insertProductChange(change: Omit<ProductChange, "status">): boolean;
  listProductChanges(): ProductChange[];
  getProductChange(id: string): ProductChange | null;
  listProductChangePage(filter?: ProductChangeListFilter): ProductChangeList;
  claimProductChange(id: string): boolean;
  markProductChange(id: string, status: DraftStatus.Proposed | DraftStatus.Failed): void;
  saveProposals(records: Array<Omit<ProposalRecord, "id">>): number;
  listWaitingProposals(): Array<ProposalRecord & { currentVersionId: string | null; currentBody: string | null }>;
  listReviewProposals(filter?: ProposalListFilter): ProposalList;
  getProposal(id: string): ReviewedProposal | null;
  rejectProposal(proposalId: string, reason: string | null, proposedBody: string): SaveResult;
  advanceProposal(input: {
    proposalId: string;
    articleId: string;
    baseVersionId: string;
    body: string | null;
    proposedBody: string;
  }): SaveResult;
  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: ReviewOutcome.Accept | ReviewOutcome.EditAndAccept;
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
