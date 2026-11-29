import type { ChangeSource, DraftStatus, GapKind, GapStatus, LearningSignal, ProposalAction, ReviewOutcome } from "../../business/terms";

export type { ChangeSource, DraftStatus, GapKind, GapStatus, LearningSignal, ProposalAction, ReviewOutcome } from "../../business/terms";

export type ArticleSummary = {
  id: string;
  title: string;
  category: string;
  tags: string[];
};

export type ArticleListItem = ArticleSummary & {
  live: boolean;
};

export type ArticleListLive = "live" | "archived";

export type ArticleListFilter = {
  id?: string;
  title?: string;
  category?: string;
  tags?: string;
  live?: ArticleListLive[];
};

export type ArticleList = {
  articles: ArticleListItem[];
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
  username: string | null;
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
  userId?: number;
};

export type AcceptedProposal = {
  proposalId: string;
  articleId: string;
  baseVersionId: string;
  title?: string;
  body: string;
  outcome: ReviewOutcome.Accept | ReviewOutcome.EditAndAccept;
  reason: string | null;
  proposedBody: string;
  userId?: number;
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
  username: string | null;
  retryUsername: string | null;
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
  username: string | null;
};

export type ReviewedProposal = ProposalRecord & {
  articleTitle: string | null;
  currentVersionId: string | null;
  currentBody: string | null;
  decision: ProposalDecision | null;
  notes: string | null;
  notesUsername: string | null;
};

export type ProposalSummary = {
  id: string;
  productChangeId: string;
  articleId: string | null;
  title: string | null;
  why: string;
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
  status?: string[];
};

export type ProductChangeList = {
  changes: Array<ProductChange & { proposalCount: number }>;
  total: number;
};

export type ProposalListFilter = {
  proposalId?: string;
  title?: string;
  articleId?: string;
  action?: string[];
  productChangeId?: string;
  state?: string[];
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

export type KnowledgeGapRecord = {
  id: string;
  question: string;
  createdAt: string;
  status: GapStatus;
  kind: GapKind;
  username: string | null;
  statusUsername: string | null;
};

export type LearningOutcome = {
  changeType: string;
  action: string;
  outcome: string;
};

export type LearningOverride = {
  changeType: string;
  action: string;
  signal: LearningSignal;
};

export interface ArticleStore {
  countArticles(): number;
  listCategories(): string[];
  listArticles(filter?: ArticleListFilter): ArticleList;
  getArticle(id: string): ArticleDetail | null;
  listVersions(articleId: string): StoredVersion[];
  versionBody(versionId: string): string | null;
  versionFields(versionId: string): { category: string; tags: string[] } | null;
  articleIdForVersion(versionId: string): string | null;
  publishedVersionId(baseVersionId: string | null, body: string): string | null;
  saveManualEdit(edit: ManualEdit): SaveResult;
  publishAcceptedProposal(proposal: AcceptedProposal): SaveResult;
  searchSections(query: string, limit: number, category?: string): RetrievedSection[];
  recordVisits(articleIds: string[]): void;
  topVisitedArticles(): VisitedArticle[];
  insertProductChange(change: Omit<ProductChange, "status" | "username" | "retryUsername"> & { userId?: number }): boolean;
  listProductChanges(): ProductChange[];
  getProductChange(id: string): ProductChange | null;
  proposalCount(productChangeId: string): number;
  listProductChangePage(filter?: ProductChangeListFilter): ProductChangeList;
  claimProductChange(id: string): boolean;
  failProposingChanges(): void;
  markProductChange(id: string, status: DraftStatus.Proposed | DraftStatus.Failed | DraftStatus.NoProposal): void;
  saveProposals(records: Array<Omit<ProposalRecord, "id">>): number;
  listReviewProposals(filter?: ProposalListFilter): ProposalList;
  getProposal(id: string): ReviewedProposal | null;
  rejectProposal(proposalId: string, reason: string | null, proposedBody: string, userId?: number): SaveResult;
  saveProposalNotes(proposalId: string, notes: string, userId?: number): SaveResult;
  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: ReviewOutcome.Accept | ReviewOutcome.EditAndAccept;
    proposedBody: string;
    userId?: number;
  }): SaveResult;
  learningOutcomes(): LearningOutcome[];
  learningOverrides(): LearningOverride[];
  learningNote(): string;
  learningActor(): string | null;
  learningRevision(): number;
  saveLearning(overrides: LearningOverride[], note: string, revision: number, userId?: number): SaveResult;
  recordGap(question: string, kind: GapKind, userId?: number): void;
  listGaps(): KnowledgeGapRecord[];
  setGapStatus(id: string, shown: GapStatus, status: GapStatus, userId?: number): SaveResult;
  createArticle(input: { title: string; category: string; tags: string[]; body: string; userId?: number }): string;
  listTags(): string[];
  userByToken(token: string): AppUser | null;
  userByUsername(username: string): AppUser | null;
  createUser(username: string, side: "admin" | "customer"): AppUser;
  noteRetry(id: string, userId: number): void;
}

export type AppUser = {
  id: number;
  username: string;
  side: "admin" | "customer";
  token: string;
};

export type VisitedArticle = {
  id: string;
  title: string;
  url: string;
  visitCount: number;
};

export type ProvidedArticle = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  url: string;
  body: string;
};
