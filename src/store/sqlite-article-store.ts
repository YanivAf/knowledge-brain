import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { log } from "../log";
import { archivedArticleBody } from "../proposals/archive";
import { sectionsFromBody } from "../sections";
import { schemaSql } from "../db/schema";
import { articleVersions, articles, reviewDecisions, sections } from "../db/schema";
import { openDatabase, type OpenedDatabase } from "../db/open";
import { ChangeSource, DraftStatus, GapKind, GapStatus, LearningSignal, ProposalAction, ProposalListState, ReviewOutcome } from "../terms";
import type {
  AcceptedProposal,
  AppUser,
  ArticleDetail,
  ArticleList,
  ArticleListFilter,
  ArticleStore,
  ArticleSummary,
  ManualEdit,
  ProductChange,
  ProductChangeList,
  ProductChangeListFilter,
  ProposalList,
  ProposalListFilter,
  ProposalRecord,
  ProposalSummary,
  ProvidedArticle,
  RetrievedSection,
  KnowledgeGapRecord,
  LearningOutcome,
  LearningOverride,
  ReviewedProposal,
  VisitedArticle,
  SaveResult,
  StoredVersion,
} from "./article-store";

const libraryLimit = 1000;

function storedSignal(effect: string): LearningSignal | null {
  if (effect === "require") {
    return LearningSignal.Propose;
  }
  if (effect === "forbid") {
    return LearningSignal.DoNotPropose;
  }
  return Object.values(LearningSignal).find((signal) => signal === effect) ?? null;
}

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
  constructor(private readonly opened: OpenedDatabase) {}

  applySchema(): void {
    this.opened.sqlite.exec(schemaSql);
    for (const statement of [
      "ALTER TABLE knowledge_gaps ADD COLUMN status TEXT NOT NULL DEFAULT 'open'",
      "ALTER TABLE knowledge_gaps ADD COLUMN kind TEXT NOT NULL DEFAULT 'unspecified'",
      "ALTER TABLE articles ADD COLUMN visit_count INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE learning_note ADD COLUMN revision INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE learning_note ADD COLUMN user_id INTEGER",
      "ALTER TABLE article_versions ADD COLUMN user_id INTEGER",
      "ALTER TABLE review_decisions ADD COLUMN user_id INTEGER",
      "ALTER TABLE knowledge_gaps ADD COLUMN user_id INTEGER",
      "ALTER TABLE knowledge_gaps ADD COLUMN status_user_id INTEGER",
      "ALTER TABLE product_changes ADD COLUMN user_id INTEGER",
      "ALTER TABLE product_changes ADD COLUMN retry_user_id INTEGER",
    ]) {
      try {
        this.opened.sqlite.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!message.includes("duplicate column name")) {
          throw error;
        }
      }
    }
    this.opened.sqlite.prepare("UPDATE knowledge_gaps SET kind = ? WHERE kind = 'unsupported'").run(GapKind.Missing);
  }

  seedIfEmpty(provided: ProvidedArticle[]): number {
    const insert = this.opened.sqlite.transaction(() => {
      const existing = this.countArticles();
      if (existing > 0) {
        return 0;
      }
      for (const article of provided) {
        this.insertCurrent(article.id, article.title, article.category, article.tags, article.url, article.body, null);
      }
      return provided.length;
    });
    const inserted = insert.immediate();
    if (inserted > 0) {
      log.info({ inserted }, "seeded articles");
    }
    return inserted;
  }

  countArticles(): number {
    const row = this.opened.sqlite.prepare("SELECT count(*) AS count FROM articles").get() as { count: number };
    return row.count;
  }

  listCategories(): string[] {
    const rows = this.opened.sqlite
      .prepare("SELECT DISTINCT category FROM articles ORDER BY category COLLATE NOCASE")
      .all() as Array<{ category: string }>;
    return rows.map((row) => row.category);
  }

  listArticles(filter: ArticleListFilter = {}): ArticleList {
    const clauses: string[] = [];
    const values: string[] = [];
    for (const column of ["id", "title"] as const) {
      const term = filter[column]?.trim();
      if (!term) {
        continue;
      }
      clauses.push(`${column} LIKE ? ESCAPE '\\'`);
      values.push(`%${term.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`);
    }
    const category = filter.category?.trim();
    if (category) {
      clauses.push("category = ? COLLATE NOCASE");
      values.push(category);
    }
    const tags = filter.tags?.trim();
    if (tags) {
      clauses.push("tags LIKE ? ESCAPE '\\'");
      values.push(`%${tags.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const total = this.opened.sqlite
      .prepare(`SELECT count(*) AS count FROM articles ${where}`)
      .get(...values) as { count: number };
    const articles = this.opened.sqlite
      .prepare(`SELECT id, title, category, tags FROM articles ${where} ORDER BY id LIMIT ?`)
      .all(...values, libraryLimit) as Array<Omit<ArticleSummary, "tags"> & { tags: string }>;
    return {
      articles: articles.map((article) => ({ ...article, tags: JSON.parse(article.tags) as string[] })),
      total: total.count,
    };
  }

  getArticle(id: string): ArticleDetail | null {
    const row = this.opened.db
      .select({
        id: articles.id,
        title: articles.title,
        category: articles.category,
        tags: articles.tags,
        url: articles.url,
        versionId: articles.currentVersionId,
        body: articleVersions.body,
      })
      .from(articles)
      .innerJoin(articleVersions, eq(articleVersions.id, articles.currentVersionId))
      .where(eq(articles.id, id))
      .get();
    if (!row) {
      return null;
    }
    return { ...row, tags: JSON.parse(row.tags) as string[] };
  }

  versionBody(versionId: string): string | null {
    const row = this.opened.sqlite
      .prepare("SELECT body FROM article_versions WHERE id = ?")
      .get(versionId) as { body: string } | undefined;
    return row?.body ?? null;
  }

  articleIdForVersion(versionId: string): string | null {
    const row = this.opened.sqlite
      .prepare("SELECT article_id AS articleId FROM article_versions WHERE id = ?")
      .get(versionId) as { articleId: string } | undefined;
    return row?.articleId ?? null;
  }

  publishedVersionId(baseVersionId: string | null, body: string): string | null {
    const row = baseVersionId === null
      ? this.opened.sqlite
        .prepare("SELECT id FROM article_versions WHERE previous_version_id IS NULL AND body = ?")
        .get(body) as { id: string } | undefined
      : this.opened.sqlite
        .prepare("SELECT id FROM article_versions WHERE previous_version_id = ? AND body = ?")
        .get(baseVersionId, body) as { id: string } | undefined;
    return row?.id ?? null;
  }

  listVersions(articleId: string): StoredVersion[] {
    return this.opened.sqlite
      .prepare(
        `SELECT article_versions.id AS id, article_versions.created_at AS createdAt,
                article_versions.previous_version_id AS previousVersionId, users.username AS username
         FROM article_versions
         LEFT JOIN users ON users.id = article_versions.user_id
         WHERE article_versions.article_id = ?
         ORDER BY article_versions.created_at`,
      )
      .all(articleId) as StoredVersion[];
  }

  saveManualEdit(edit: ManualEdit): SaveResult {
    return this.publish({
      articleId: edit.articleId,
      baseVersionId: edit.baseVersionId,
      body: edit.body,
      title: edit.title,
      category: edit.category,
      tags: JSON.stringify(edit.tags),
      decision: null,
      userId: edit.userId ?? null,
    });
  }

  publishAcceptedProposal(proposal: AcceptedProposal): SaveResult {
    return this.publish({
      articleId: proposal.articleId,
      baseVersionId: proposal.baseVersionId,
      body: proposal.body,
      decision: proposal,
      userId: proposal.userId ?? null,
    });
  }

  private publish(input: {
    articleId: string;
    baseVersionId: string;
    body: string;
    title?: string;
    category?: string;
    tags?: string;
    decision: AcceptedProposal | null;
    userId: number | null;
  }): SaveResult {
    const run = this.opened.sqlite.transaction((): SaveResult => {
      const current = this.opened.db
        .select()
        .from(articles)
        .where(eq(articles.id, input.articleId))
        .get();
      if (!current) {
        return { ok: false, reason: "missing" };
      }
      if (current.currentVersionId !== input.baseVersionId) {
        return { ok: false, reason: "conflict" };
      }
      if (input.decision) {
        const existing = this.opened.db
          .select({ id: reviewDecisions.id })
          .from(reviewDecisions)
          .where(eq(reviewDecisions.proposalId, input.decision.proposalId))
          .get();
        if (existing) {
          return { ok: false, reason: "already_decided" };
        }
      }
      const versionId = randomUUID();
      this.opened.db.insert(articleVersions).values({
        id: versionId,
        articleId: input.articleId,
        body: input.body,
        createdAt: new Date().toISOString(),
        previousVersionId: current.currentVersionId,
        userId: input.userId,
      }).run();
      const title = input.title ?? current.title;
      const category = input.category ?? current.category;
      const tags = input.tags ?? current.tags;
      const updated = this.opened.db
        .update(articles)
        .set({ currentVersionId: versionId, title, category, tags })
        .where(and(eq(articles.id, input.articleId), eq(articles.currentVersionId, input.baseVersionId)))
        .run();
      if (updated.changes !== 1) {
        throw new VersionConflict();
      }
      this.replaceSections(input.articleId, versionId, title, category, tags, input.body);
      if (input.decision) {
        this.opened.db.insert(reviewDecisions).values({
          id: randomUUID(),
          proposalId: input.decision.proposalId,
          outcome: input.decision.outcome,
          reason: input.decision.reason,
          keptBody: input.body,
          proposedBody: input.decision.proposedBody,
          userId: input.userId,
        }).run();
      }
      return { ok: true, versionId };
    });
    try {
      return run.immediate();
    } catch (error) {
      if (error instanceof VersionConflict) {
        return { ok: false, reason: "conflict" };
      }
      throw error;
    }
  }

  private insertCurrent(
    id: string,
    title: string,
    category: string,
    tags: string[],
    url: string,
    body: string,
    previousVersionId: string | null,
    userId: number | null = null,
  ): void {
    const versionId = randomUUID();
    const tagText = JSON.stringify(tags);
    this.opened.db.insert(articleVersions).values({
      id: versionId,
      articleId: id,
      body,
      createdAt: new Date().toISOString(),
      previousVersionId,
      userId,
    }).run();
    this.opened.db.insert(articles).values({
      id,
      title,
      category,
      tags: tagText,
      url,
      currentVersionId: versionId,
    }).run();
    this.replaceSections(id, versionId, title, category, tagText, body);
  }

  private replaceSections(
    articleId: string,
    versionId: string,
    title: string,
    category: string,
    tags: string,
    body: string,
  ): void {
    this.opened.db.delete(sections).where(eq(sections.articleId, articleId)).run();
    this.opened.sqlite.prepare("DELETE FROM sections_fts WHERE article_id = ?").run(articleId);
    const drafts = sectionsFromBody(title, body);
    drafts.forEach((draft, position) => {
      const sectionId = randomUUID();
      this.opened.db.insert(sections).values({
        id: sectionId,
        articleId,
        versionId,
        heading: draft.heading,
        text: draft.text,
        position,
      }).run();
      this.opened.sqlite
        .prepare(
          `INSERT INTO sections_fts (section_id, article_id, version_id, heading, text, title, category, tags)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(sectionId, articleId, versionId, draft.heading, draft.text, title, category, tags);
    });
  }

  searchSections(query: string, limit: number, category?: string): RetrievedSection[] {
    const match = ftsOrQuery(query);
    if (match.length === 0) {
      return [];
    }
    const narrowed = category?.trim() ?? "";
    return this.opened.sqlite
      .prepare(
        `SELECT sections_fts.article_id AS articleId, articles.title AS title, articles.url AS url,
                sections_fts.version_id AS versionId, sections_fts.heading AS heading, sections_fts.text AS text
         FROM sections_fts
         JOIN articles ON articles.id = sections_fts.article_id
         JOIN article_versions ON article_versions.id = articles.current_version_id
         WHERE sections_fts MATCH ?
           AND sections_fts.version_id = articles.current_version_id
           AND article_versions.body != ?
           AND (? = '' OR articles.category = ? COLLATE NOCASE)
         ORDER BY rank
         LIMIT ?`,
      )
      .all(match, archivedArticleBody, narrowed, narrowed, limit) as RetrievedSection[];
  }

  recordVisits(articleIds: string[]): void {
    const ids = [...new Set(articleIds)];
    if (ids.length === 0) {
      return;
    }
    const update = this.opened.sqlite.prepare("UPDATE articles SET visit_count = visit_count + 1 WHERE id = ?");
    this.opened.sqlite.transaction(() => {
      for (const id of ids) {
        update.run(id);
      }
    })();
  }

  topVisitedArticles(): VisitedArticle[] {
    return this.opened.sqlite
      .prepare(
        `SELECT id, title, url, visit_count AS visitCount
         FROM articles
         ORDER BY visit_count DESC, id ASC
         LIMIT 10`,
      )
      .all() as VisitedArticle[];
  }

  insertProductChange(change: Omit<ProductChange, "status" | "username" | "retryUsername"> & { userId?: number }): boolean {
    const result = this.opened.sqlite
      .prepare(
        `INSERT OR IGNORE INTO product_changes
         (id, source, title, change_type, plans_affected, description, published_at, status, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        change.id,
        change.source,
        change.title,
        change.changeType,
        change.plansAffected,
        change.description,
        change.publishedAt,
        DraftStatus.Received,
        change.userId ?? null,
      );
    return result.changes === 1;
  }

  listProductChanges(): ProductChange[] {
    return this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status,
                (SELECT username FROM users WHERE users.id = product_changes.user_id) AS username,
                (SELECT username FROM users WHERE users.id = product_changes.retry_user_id) AS retryUsername
         FROM product_changes ORDER BY id`,
      )
      .all() as ProductChange[];
  }

  proposalCount(productChangeId: string): number {
    const row = this.opened.sqlite
      .prepare("SELECT count(*) AS count FROM proposals WHERE product_change_id = ?")
      .get(productChangeId) as { count: number };
    return row.count;
  }

  getProductChange(id: string): ProductChange | null {
    const row = this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status,
                (SELECT username FROM users WHERE users.id = product_changes.user_id) AS username,
                (SELECT username FROM users WHERE users.id = product_changes.retry_user_id) AS retryUsername
         FROM product_changes WHERE id = ?`,
      )
      .get(id) as ProductChange | undefined;
    return row ?? null;
  }

  listProductChangePage(filter: ProductChangeListFilter = {}): ProductChangeList {
    const clauses: string[] = [];
    const values: string[] = [];
    const id = filter.id?.trim();
    if (id) {
      clauses.push("id LIKE ? ESCAPE '\\'");
      values.push(likeTerm(id));
    }
    const title = filter.title?.trim();
    if (title) {
      clauses.push("title LIKE ? ESCAPE '\\'");
      values.push(likeTerm(title));
    }
    const publishedAt = filter.publishedAt?.trim();
    if (publishedAt) {
      clauses.push("coalesce(published_at, '') LIKE ? ESCAPE '\\'");
      values.push(likeTerm(publishedAt));
    }
    const plans = filter.plans?.trim();
    if (plans) {
      clauses.push("plans_affected LIKE ? ESCAPE '\\'");
      values.push(likeTerm(plans));
    }
    const source = filter.source?.trim();
    if (source === ChangeSource.Feed || source === ChangeSource.Manual) {
      clauses.push("source = ?");
      values.push(source);
    } else if (source) {
      clauses.push("1 = 0");
    }
    const statuses = filter.status ?? [];
    if (statuses.length > 0) {
      const known = statuses.filter((status) => Object.values(DraftStatus).includes(status as DraftStatus));
      if (known.length === 0) {
        clauses.push("1 = 0");
      } else {
        clauses.push(`status IN (${known.map(() => "?").join(", ")})`);
        values.push(...known);
      }
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const total = this.opened.sqlite
      .prepare(`SELECT count(*) AS count FROM product_changes ${where}`)
      .get(...values) as { count: number };
    const changes = this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status,
                (SELECT count(*) FROM proposals WHERE proposals.product_change_id = product_changes.id) AS proposalCount,
                (SELECT username FROM users WHERE users.id = product_changes.user_id) AS username,
                (SELECT username FROM users WHERE users.id = product_changes.retry_user_id) AS retryUsername
         FROM product_changes ${where}
         ORDER BY published_at DESC, id DESC
         LIMIT ?`,
      )
      .all(...values, libraryLimit) as Array<ProductChange & { proposalCount: number }>;
    return { changes, total: total.count };
  }

  claimProductChange(id: string): boolean {
    const result = this.opened.sqlite
      .prepare(
        `UPDATE product_changes SET status = ?
         WHERE id = ? AND status IN (?, ?)`,
      )
      .run(DraftStatus.Proposing, id, DraftStatus.Received, DraftStatus.Failed);
    return result.changes === 1;
  }

  failProposingChanges(): void {
    this.opened.sqlite
      .prepare("UPDATE product_changes SET status = ? WHERE status = ?")
      .run(DraftStatus.Failed, DraftStatus.Proposing);
  }

  markProductChange(id: string, status: DraftStatus.Proposed | DraftStatus.Failed | DraftStatus.NoProposal): void {
    this.opened.sqlite.prepare("UPDATE product_changes SET status = ? WHERE id = ?").run(status, id);
  }

  saveProposals(records: Array<Omit<ProposalRecord, "id">>): number {
    const insert = this.opened.sqlite.prepare(
      `INSERT OR IGNORE INTO proposals
       (id, product_change_id, article_id, title, action, why, proposed_body, base_version_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    let saved = 0;
    const run = this.opened.sqlite.transaction(() => {
      for (const record of records) {
        const result = insert.run(
          randomUUID(),
          record.productChangeId,
          record.articleId,
          record.title,
          record.action,
          record.why,
          record.proposedBody,
          record.baseVersionId,
        );
        saved += result.changes;
      }
    });
    run.immediate();
    return saved;
  }

  listWaitingProposals(): Array<ProposalRecord & { currentVersionId: string | null; currentBody: string | null }> {
    return this.opened.sqlite
      .prepare(
        `SELECT proposals.id AS id, proposals.product_change_id AS productChangeId,
                proposals.article_id AS articleId, proposals.title AS title, proposals.action AS action,
                proposals.why AS why, proposals.proposed_body AS proposedBody,
                proposals.base_version_id AS baseVersionId,
                articles.current_version_id AS currentVersionId, article_versions.body AS currentBody
         FROM proposals
         LEFT JOIN review_decisions ON review_decisions.proposal_id = proposals.id
         LEFT JOIN articles ON articles.id = proposals.article_id
         LEFT JOIN article_versions ON article_versions.id = articles.current_version_id
         WHERE review_decisions.id IS NULL
         ORDER BY proposals.product_change_id, proposals.action`,
      )
      .all() as Array<ProposalRecord & { currentVersionId: string | null; currentBody: string | null }>;
  }

  listReviewProposals(filter: ProposalListFilter = {}): ProposalList {
    const clauses: string[] = [];
    const values: string[] = [];
    const title = filter.title?.trim();
    if (title) {
      clauses.push("coalesce(proposals.title, proposals.article_id, '') LIKE ? ESCAPE '\\'");
      values.push(likeTerm(title));
    }
    const actions = filter.action ?? [];
    if (actions.length > 0) {
      const known = actions.filter((action) => action === ProposalAction.New || action === ProposalAction.Update || action === ProposalAction.Archive);
      if (known.length === 0) {
        clauses.push("1 = 0");
      } else {
        clauses.push(`proposals.action IN (${known.map(() => "?").join(", ")})`);
        values.push(...known);
      }
    }
    const productChangeId = filter.productChangeId?.trim();
    if (productChangeId) {
      clauses.push("proposals.product_change_id LIKE ? ESCAPE '\\'");
      values.push(likeTerm(productChangeId));
    }
    const states = filter.state ?? [];
    if (states.length > 0) {
      const parts: string[] = [];
      for (const state of states) {
        if (state === ProposalListState.Open) {
          parts.push("review_decisions.id IS NULL AND (proposals.article_id IS NULL OR proposals.base_version_id IS articles.current_version_id)");
        } else if (state === ProposalListState.Outdated) {
          parts.push("review_decisions.id IS NULL AND proposals.article_id IS NOT NULL AND proposals.base_version_id IS NOT articles.current_version_id");
        } else if (state === ReviewOutcome.Accept || state === ReviewOutcome.EditAndAccept || state === ReviewOutcome.Reject) {
          parts.push("review_decisions.outcome = ?");
          values.push(state);
        }
      }
      clauses.push(parts.length > 0 ? `(${parts.join(" OR ")})` : "1 = 0");
    }
    if (filter.openedOnly) {
      clauses.push("review_decisions.id IS NULL");
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const from = `FROM proposals
         LEFT JOIN review_decisions ON review_decisions.proposal_id = proposals.id
         LEFT JOIN articles ON articles.id = proposals.article_id`;
    const total = this.opened.sqlite
      .prepare(`SELECT count(*) AS count ${from} ${where}`)
      .get(...values) as { count: number };
    const rows = this.opened.sqlite
      .prepare(
        `SELECT proposals.id AS id, proposals.product_change_id AS productChangeId,
                proposals.article_id AS articleId, proposals.title AS title, proposals.action AS action,
                proposals.base_version_id AS baseVersionId,
                articles.current_version_id AS currentVersionId,
                review_decisions.outcome AS outcome
         ${from}
         ${where}
         ORDER BY proposals.rowid DESC
         LIMIT ?`,
      )
      .all(...values, libraryLimit) as Array<Omit<ProposalSummary, "outcome"> & { outcome: string | null }>;
    return {
      proposals: rows.map((row) => ({ ...row, outcome: reviewOutcome(row.outcome) })),
      total: total.count,
    };
  }

  getProposal(id: string): ReviewedProposal | null {
    const row = this.opened.sqlite
      .prepare(
        `SELECT proposals.id AS id, proposals.product_change_id AS productChangeId,
                proposals.article_id AS articleId, proposals.title AS title, proposals.action AS action,
                proposals.why AS why, proposals.proposed_body AS proposedBody,
                proposals.base_version_id AS baseVersionId,
                articles.current_version_id AS currentVersionId, article_versions.body AS currentBody,
                review_decisions.outcome AS outcome, review_decisions.reason AS reason,
                review_decisions.kept_body AS keptBody, review_decisions.proposed_body AS submittedBody,
                (SELECT username FROM users WHERE users.id = review_decisions.user_id) AS username
         FROM proposals
         LEFT JOIN review_decisions ON review_decisions.proposal_id = proposals.id
         LEFT JOIN articles ON articles.id = proposals.article_id
         LEFT JOIN article_versions ON article_versions.id = articles.current_version_id
         WHERE proposals.id = ?`,
      )
      .get(id) as (Omit<ReviewedProposal, "decision"> & {
        outcome: string | null;
        reason: string | null;
        keptBody: string | null;
        submittedBody: string | null;
        username: string | null;
      }) | undefined;
    if (!row) {
      return null;
    }
    const outcome = reviewOutcome(row.outcome);
    return {
      id: row.id,
      productChangeId: row.productChangeId,
      articleId: row.articleId,
      title: row.title,
      action: row.action,
      why: row.why,
      proposedBody: row.proposedBody,
      baseVersionId: row.baseVersionId,
      currentVersionId: row.currentVersionId,
      currentBody: row.currentBody,
      decision: outcome
        ? { outcome, reason: row.reason, keptBody: row.keptBody, proposedBody: row.submittedBody, username: row.username }
        : null,
    };
  }

  rejectProposal(proposalId: string, reason: string | null, proposedBody: string, userId?: number): SaveResult {
    const run = this.opened.sqlite.transaction((): SaveResult => {
      const existing = this.opened.sqlite
        .prepare("SELECT id FROM review_decisions WHERE proposal_id = ?")
        .get(proposalId);
      if (existing) {
        return { ok: false, reason: "already_decided" };
      }
      const proposal = this.opened.sqlite.prepare("SELECT id FROM proposals WHERE id = ?").get(proposalId);
      if (!proposal) {
        return { ok: false, reason: "missing" };
      }
      this.opened.sqlite
        .prepare(
          `INSERT INTO review_decisions (id, proposal_id, outcome, reason, kept_body, proposed_body, user_id)
           VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        )
        .run(randomUUID(), proposalId, ReviewOutcome.Reject, reason, proposedBody, userId ?? null);
      return { ok: true, versionId: "" };
    });
    return run.immediate();
  }

  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: ReviewOutcome.Accept | ReviewOutcome.EditAndAccept;
    proposedBody: string;
    userId?: number;
  }): SaveResult {
    const run = this.opened.sqlite.transaction((): SaveResult => {
      const existing = this.opened.sqlite
        .prepare("SELECT id FROM review_decisions WHERE proposal_id = ?")
        .get(input.proposalId);
      if (existing) {
        return { ok: false, reason: "already_decided" };
      }
      const articleId = `kb-${randomUUID().slice(0, 8)}`;
      this.insertCurrent(
        articleId,
        input.title,
        categoryForNewArticle(input.title, input.body),
        [],
        helpArticleUrl(articleId, input.title),
        input.body,
        null,
        input.userId ?? null,
      );
      const article = this.getArticle(articleId);
      this.opened.db.insert(reviewDecisions).values({
        id: randomUUID(),
        proposalId: input.proposalId,
        outcome: input.outcome,
        reason: input.reason,
        keptBody: input.body,
        proposedBody: input.proposedBody,
        userId: input.userId ?? null,
      }).run();
      return { ok: true, versionId: article?.versionId ?? "" };
    });
    return run.immediate();
  }

  learningOutcomes(): LearningOutcome[] {
    return this.opened.sqlite
      .prepare(
        `SELECT product_changes.change_type AS changeType, proposals.action AS action, review_decisions.outcome AS outcome
         FROM review_decisions
         JOIN proposals ON proposals.id = review_decisions.proposal_id
         JOIN product_changes ON product_changes.id = proposals.product_change_id`,
      )
      .all() as LearningOutcome[];
  }

  learningOverrides(): LearningOverride[] {
    const rows = this.opened.sqlite
      .prepare("SELECT change_type AS changeType, action, effect FROM learning_pins")
      .all() as Array<{ changeType: string; action: string; effect: string }>;
    return rows.flatMap((row) => {
      const signal = storedSignal(row.effect);
      return signal ? [{ changeType: row.changeType, action: row.action, signal }] : [];
    });
  }

  learningNote(): string {
    const row = this.opened.sqlite
      .prepare("SELECT body FROM learning_note WHERE id = 'note'")
      .get() as { body: string } | undefined;
    return row?.body ?? "";
  }

  learningRevision(): number {
    const row = this.opened.sqlite
      .prepare("SELECT revision FROM learning_note WHERE id = 'note'")
      .get() as { revision: number } | undefined;
    return row?.revision ?? 0;
  }

  learningActor(): string | null {
    const row = this.opened.sqlite
      .prepare(
        `SELECT users.username AS username
         FROM learning_note
         LEFT JOIN users ON users.id = learning_note.user_id
         WHERE learning_note.id = 'note'`,
      )
      .get() as { username: string | null } | undefined;
    return row?.username ?? null;
  }

  saveLearning(overrides: LearningOverride[], note: string, revision: number, userId?: number): SaveResult {
    const run = this.opened.sqlite.transaction((): SaveResult => {
      const current = this.learningRevision();
      if (current !== revision) {
        return { ok: false, reason: "conflict" };
      }
      const next = current + 1;
      this.opened.sqlite.prepare("DELETE FROM learning_pins").run();
      const insert = this.opened.sqlite.prepare("INSERT INTO learning_pins (change_type, action, effect) VALUES (?, ?, ?)");
      for (const override of overrides) {
        insert.run(override.changeType, override.action, override.signal);
      }
      const saved = this.opened.sqlite
        .prepare(
          `INSERT INTO learning_note (id, body, revision, user_id) VALUES ('note', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET body = excluded.body, revision = excluded.revision, user_id = excluded.user_id
           WHERE learning_note.revision = ?`,
        )
        .run(note, next, userId ?? null, current);
      if (saved.changes !== 1) {
        throw new Error("learning-conflict");
      }
      return { ok: true, versionId: String(next) };
    });
    try {
      return run.immediate();
    } catch (error) {
      if (error instanceof Error && error.message === "learning-conflict") {
        return { ok: false, reason: "conflict" };
      }
      throw error;
    }
  }

  recordGap(question: string, kind: GapKind, userId?: number): void {
    this.opened.sqlite
      .prepare("INSERT INTO knowledge_gaps (id, question, created_at, status, kind, user_id) VALUES (?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), question, new Date().toISOString(), GapStatus.Open, kind, userId ?? null);
  }

  listGaps(): KnowledgeGapRecord[] {
    return this.opened.sqlite
      .prepare(
        `SELECT knowledge_gaps.id AS id, question, created_at AS createdAt, status, kind,
                asked.username AS username, changed.username AS statusUsername
         FROM knowledge_gaps
         LEFT JOIN users asked ON asked.id = knowledge_gaps.user_id
         LEFT JOIN users changed ON changed.id = knowledge_gaps.status_user_id
         WHERE kind = ? ORDER BY created_at DESC`,
      )
      .all(GapKind.Missing) as KnowledgeGapRecord[];
  }

  setGapStatus(id: string, shown: GapStatus, status: GapStatus, userId?: number): SaveResult {
    const saved = this.opened.sqlite
      .prepare("UPDATE knowledge_gaps SET status = ?, status_user_id = ? WHERE id = ? AND status = ?")
      .run(status, status === GapStatus.Open ? null : userId ?? null, id, shown);
    return saved.changes === 1 ? { ok: true, versionId: id } : { ok: false, reason: "conflict" };
  }

  createArticle(input: { title: string; category: string; tags: string[]; body: string; userId?: number }): string {
    const articleId = `kb-${randomUUID().slice(0, 8)}`;
    this.insertCurrent(
      articleId,
      input.title,
      input.category,
      input.tags,
      `https://help.taskflow.example/articles/${articleId}`,
      input.body,
      null,
      input.userId ?? null,
    );
    return articleId;
  }

  listTags(): string[] {
    const rows = this.opened.sqlite.prepare("SELECT tags FROM articles").all() as Array<{ tags: string }>;
    const tags = new Set<string>();
    for (const row of rows) {
      const parsed: unknown = JSON.parse(row.tags);
      if (!Array.isArray(parsed)) {
        continue;
      }
      for (const tag of parsed) {
        if (typeof tag === "string" && tag.trim().length > 0) {
          tags.add(tag);
        }
      }
    }
    return [...tags].sort((left, right) => left.localeCompare(right));
  }

  userByToken(token: string): AppUser | null {
    const row = this.opened.sqlite
      .prepare("SELECT id, username, side, token FROM users WHERE token = ?")
      .get(token) as AppUser | undefined;
    return row ?? null;
  }

  userByUsername(username: string): AppUser | null {
    const row = this.opened.sqlite
      .prepare("SELECT id, username, side, token FROM users WHERE username = ? COLLATE NOCASE")
      .get(username) as AppUser | undefined;
    return row ?? null;
  }

  createUser(username: string, side: "admin" | "customer"): AppUser {
    const token = randomUUID();
    const saved = this.opened.sqlite
      .prepare("INSERT INTO users (username, side, token) VALUES (?, ?, ?)")
      .run(username, side, token);
    return { id: Number(saved.lastInsertRowid), username, side, token };
  }

  noteRetry(id: string, userId: number): void {
    this.opened.sqlite.prepare("UPDATE product_changes SET retry_user_id = ? WHERE id = ?").run(userId, id);
  }
}

class VersionConflict extends Error {}

const stopWords = new Set(["a", "an", "the", "is", "are", "to", "of", "on", "in", "for", "and", "or", "how", "do", "i", "what", "can", "my", "me", "does", "with", "when", "where"]);

function reviewOutcome(value: string | null): ReviewOutcome | null {
  if (value === ReviewOutcome.Accept || value === ReviewOutcome.EditAndAccept || value === ReviewOutcome.Reject) {
    return value;
  }
  return null;
}

const helpCategories = ["Plans & Billing", "Integrations", "Automations", "Views", "Boards"] as const;

function categoryForNewArticle(title: string, body: string): string {
  const text = `${title}\n${body}`.toLowerCase();
  return helpCategories.find((category) => text.includes(category.toLowerCase())) ?? "Boards";
}

function helpArticleUrl(id: string, title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `https://help.taskflow.example/articles/${id}${slug.length > 0 ? `-${slug}` : ""}`;
}

function likeTerm(term: string): string {
  return `%${term.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
}

function ftsOrQuery(query: string): string {
  const terms = query
    .replaceAll('"', " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
  const useful = terms.filter((term) => !stopWords.has(term.toLowerCase()));
  const chosen = useful.length > 0 ? useful : terms;
  return chosen.map((term) => `"${term.replaceAll('"', "")}"`).join(" OR ");
}
