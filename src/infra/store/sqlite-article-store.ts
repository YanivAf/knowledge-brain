import { readFileSync } from "node:fs";
import { log } from "../log";
import { schemaSql } from "../db/schema";
import { openDatabase } from "../db/open";
import type { SqlExecutor } from "../db/sql-executor";
import type { ArticleStore, ProvidedArticle } from "./article-store.types";
import { ArticlePersistence } from "./sqlite/article-persistence";
import { GapPersistence } from "./sqlite/gap-persistence";
import { LearningPersistence } from "./sqlite/learning-persistence";
import { ProductChangePersistence } from "./sqlite/product-change-persistence";
import { ProposalPersistence } from "./sqlite/proposal-persistence";
import { UserPersistence } from "./sqlite/user-persistence";

export type AppStore = ArticleStore & {
  seedIfEmpty(provided: ProvidedArticle[]): number;
  applySchema(): void;
};

export function createArticleStore(databasePath: string): AppStore {
  return new SqliteArticleStore(openDatabase(databasePath));
}

export function loadProvidedArticles(path: string | URL): ProvidedArticle[] {
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error("The article file is not a list.");
  }
  return parsed.map((item) => {
    const article = item as ProvidedArticle;
    return {
      id: article.id,
      title: article.title,
      category: article.category,
      tags: article.tags,
      url: article.url,
      body: article.body,
    };
  });
}

class SqliteArticleStore implements ArticleStore {
  private readonly articles: ArticlePersistence;
  private readonly changes: ProductChangePersistence;
  private readonly proposals: ProposalPersistence;
  private readonly learning: LearningPersistence;
  private readonly gaps: GapPersistence;
  private readonly users: UserPersistence;

  constructor(private readonly db: SqlExecutor) {
    this.articles = new ArticlePersistence(db);
    this.changes = new ProductChangePersistence(db);
    this.proposals = new ProposalPersistence(db, this.articles);
    this.learning = new LearningPersistence(db);
    this.gaps = new GapPersistence(db);
    this.users = new UserPersistence(db);
  }

  applySchema(): void {
    this.db.exec(schemaSql);
  }

  seedIfEmpty(provided: ProvidedArticle[]): number {
    const inserted = this.articles.seedIfEmpty(provided);
    if (inserted > 0) {
      log.info({ inserted }, "seeded articles");
    }
    return inserted;
  }

  countArticles = () => this.articles.countArticles();
  listCategories = () => this.articles.listCategories();
  listArticles = (...args: Parameters<ArticlePersistence["listArticles"]>) => this.articles.listArticles(...args);
  getArticle = (...args: Parameters<ArticlePersistence["getArticle"]>) => this.articles.getArticle(...args);
  versionBody = (...args: Parameters<ArticlePersistence["versionBody"]>) => this.articles.versionBody(...args);
  versionFields = (...args: Parameters<ArticlePersistence["versionFields"]>) => this.articles.versionFields(...args);
  articleIdForVersion = (...args: Parameters<ArticlePersistence["articleIdForVersion"]>) => this.articles.articleIdForVersion(...args);
  publishedVersionId = (...args: Parameters<ArticlePersistence["publishedVersionId"]>) => this.articles.publishedVersionId(...args);
  listVersions = (...args: Parameters<ArticlePersistence["listVersions"]>) => this.articles.listVersions(...args);
  saveManualEdit = (...args: Parameters<ArticlePersistence["saveManualEdit"]>) => this.articles.saveManualEdit(...args);
  publishAcceptedProposal = (...args: Parameters<ArticlePersistence["publishAcceptedProposal"]>) => this.articles.publishAcceptedProposal(...args);
  searchSections = (...args: Parameters<ArticlePersistence["searchSections"]>) => this.articles.searchSections(...args);
  recordVisits = (...args: Parameters<ArticlePersistence["recordVisits"]>) => this.articles.recordVisits(...args);
  topVisitedArticles = () => this.articles.topVisitedArticles();
  createArticle = (...args: Parameters<ArticlePersistence["createArticle"]>) => this.articles.createArticle(...args);
  listTags = () => this.articles.listTags();

  insertProductChange = (...args: Parameters<ProductChangePersistence["insertProductChange"]>) => this.changes.insertProductChange(...args);
  listProductChanges = () => this.changes.listProductChanges();
  proposalCount = (...args: Parameters<ProductChangePersistence["proposalCount"]>) => this.changes.proposalCount(...args);
  getProductChange = (...args: Parameters<ProductChangePersistence["getProductChange"]>) => this.changes.getProductChange(...args);
  listProductChangePage = (...args: Parameters<ProductChangePersistence["listProductChangePage"]>) => this.changes.listProductChangePage(...args);
  claimProductChange = (...args: Parameters<ProductChangePersistence["claimProductChange"]>) => this.changes.claimProductChange(...args);
  failProposingChanges = () => this.changes.failProposingChanges();
  markProductChange = (...args: Parameters<ProductChangePersistence["markProductChange"]>) => this.changes.markProductChange(...args);
  noteRetry = (...args: Parameters<ProductChangePersistence["noteRetry"]>) => this.changes.noteRetry(...args);

  saveProposals = (...args: Parameters<ProposalPersistence["saveProposals"]>) => this.proposals.saveProposals(...args);
  listReviewProposals = (...args: Parameters<ProposalPersistence["listReviewProposals"]>) => this.proposals.listReviewProposals(...args);
  getProposal = (...args: Parameters<ProposalPersistence["getProposal"]>) => this.proposals.getProposal(...args);
  rejectProposal = (...args: Parameters<ProposalPersistence["rejectProposal"]>) => this.proposals.rejectProposal(...args);
  saveProposalNotes = (...args: Parameters<ProposalPersistence["saveProposalNotes"]>) => this.proposals.saveProposalNotes(...args);
  publishNewArticle = (...args: Parameters<ProposalPersistence["publishNewArticle"]>) => this.proposals.publishNewArticle(...args);

  learningOutcomes = () => this.learning.learningOutcomes();
  learningOverrides = () => this.learning.learningOverrides();
  learningNote = () => this.learning.learningNote();
  learningRevision = () => this.learning.learningRevision();
  learningActor = () => this.learning.learningActor();
  saveLearning = (...args: Parameters<LearningPersistence["saveLearning"]>) => this.learning.saveLearning(...args);

  recordGap = (...args: Parameters<GapPersistence["recordGap"]>) => this.gaps.recordGap(...args);
  listGaps = () => this.gaps.listGaps();
  setGapStatus = (...args: Parameters<GapPersistence["setGapStatus"]>) => this.gaps.setGapStatus(...args);

  userByToken = (...args: Parameters<UserPersistence["userByToken"]>) => this.users.userByToken(...args);
  userByUsername = (...args: Parameters<UserPersistence["userByUsername"]>) => this.users.userByUsername(...args);
  createUser = (...args: Parameters<UserPersistence["createUser"]>) => this.users.createUser(...args);
}