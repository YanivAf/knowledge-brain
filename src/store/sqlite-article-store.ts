import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, asc, eq } from "drizzle-orm";
import { log } from "../log";
import { sectionsFromBody } from "../sections";
import { articleVersions, articles, reviewDecisions, sections } from "../db/schema";
import { openDatabase, type OpenedDatabase } from "../db/open";
import { ChangeSource, DraftStatus, ProposalAction, ProposalListState, ReviewOutcome } from "../terms";
import type {
  AcceptedProposal,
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
  ReviewMemory,
  ReviewedProposal,
  SaveResult,
  StoredVersion,
} from "./article-store";

const libraryLimit = 1000;

export type AppStore = ArticleStore & {
  seedIfEmpty(provided: ProvidedArticle[]): number;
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
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const total = this.opened.sqlite
      .prepare(`SELECT count(*) AS count FROM articles ${where}`)
      .get(...values) as { count: number };
    const articles = this.opened.sqlite
      .prepare(`SELECT id, title, category FROM articles ${where} ORDER BY id LIMIT ?`)
      .all(...values, libraryLimit) as ArticleSummary[];
    return { articles, total: total.count };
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
    return this.opened.db
      .select({
        id: articleVersions.id,
        createdAt: articleVersions.createdAt,
        previousVersionId: articleVersions.previousVersionId,
      })
      .from(articleVersions)
      .where(eq(articleVersions.articleId, articleId))
      .orderBy(asc(articleVersions.createdAt))
      .all();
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
    });
  }

  publishAcceptedProposal(proposal: AcceptedProposal): SaveResult {
    return this.publish({
      articleId: proposal.articleId,
      baseVersionId: proposal.baseVersionId,
      body: proposal.body,
      decision: proposal,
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
  ): void {
    const versionId = randomUUID();
    const tagText = JSON.stringify(tags);
    this.opened.db.insert(articleVersions).values({
      id: versionId,
      articleId: id,
      body,
      createdAt: new Date().toISOString(),
      previousVersionId,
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

  searchSections(query: string, limit: number): RetrievedSection[] {
    const match = ftsOrQuery(query);
    if (match.length === 0) {
      return [];
    }
    return this.opened.sqlite
      .prepare(
        `SELECT sections_fts.article_id AS articleId, articles.title AS title, articles.url AS url,
                sections_fts.version_id AS versionId, sections_fts.heading AS heading, sections_fts.text AS text
         FROM sections_fts
         JOIN articles ON articles.id = sections_fts.article_id
         WHERE sections_fts MATCH ?
         ORDER BY rank
         LIMIT ?`,
      )
      .all(match, limit) as RetrievedSection[];
  }

  insertProductChange(change: Omit<ProductChange, "status">): boolean {
    const result = this.opened.sqlite
      .prepare(
        `INSERT OR IGNORE INTO product_changes
         (id, source, title, change_type, plans_affected, description, published_at, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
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
      );
    return result.changes === 1;
  }

  listProductChanges(): ProductChange[] {
    return this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status
         FROM product_changes ORDER BY id`,
      )
      .all() as ProductChange[];
  }

  getProductChange(id: string): ProductChange | null {
    const row = this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status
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
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const total = this.opened.sqlite
      .prepare(`SELECT count(*) AS count FROM product_changes ${where}`)
      .get(...values) as { count: number };
    const changes = this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status
         FROM product_changes ${where}
         ORDER BY published_at DESC, id DESC
         LIMIT ?`,
      )
      .all(...values, libraryLimit) as ProductChange[];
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

  markProductChange(id: string, status: DraftStatus.Proposed | DraftStatus.Failed): void {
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
    const action = filter.action?.trim();
    if (action === ProposalAction.New || action === ProposalAction.Update || action === ProposalAction.Archive) {
      clauses.push("proposals.action = ?");
      values.push(action);
    } else if (action) {
      clauses.push("1 = 0");
    }
    const productChangeId = filter.productChangeId?.trim();
    if (productChangeId) {
      clauses.push("proposals.product_change_id LIKE ? ESCAPE '\\'");
      values.push(likeTerm(productChangeId));
    }
    const state = filter.state?.trim() ?? "";
    if (state === ProposalListState.Open) {
      clauses.push("review_decisions.id IS NULL AND (proposals.article_id IS NULL OR proposals.base_version_id IS articles.current_version_id)");
    } else if (state === ProposalListState.Outdated) {
      clauses.push("review_decisions.id IS NULL AND proposals.article_id IS NOT NULL AND proposals.base_version_id IS NOT articles.current_version_id");
    } else if (state === ReviewOutcome.Accept || state === ReviewOutcome.EditAndAccept || state === ReviewOutcome.Reject) {
      clauses.push("review_decisions.outcome = ?");
      values.push(state);
    } else if (state) {
      clauses.push("1 = 0");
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
                review_decisions.kept_body AS keptBody, review_decisions.proposed_body AS submittedBody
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
        ? { outcome, reason: row.reason, keptBody: row.keptBody, proposedBody: row.submittedBody }
        : null,
    };
  }

  rejectProposal(proposalId: string, reason: string | null, proposedBody: string): SaveResult {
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
          `INSERT INTO review_decisions (id, proposal_id, outcome, reason, kept_body, proposed_body)
           VALUES (?, ?, ?, ?, NULL, ?)`,
        )
        .run(randomUUID(), proposalId, ReviewOutcome.Reject, reason, proposedBody);
      return { ok: true, versionId: "" };
    });
    return run.immediate();
  }

  advanceProposal(input: {
    proposalId: string;
    articleId: string;
    baseVersionId: string;
    body: string | null;
    proposedBody: string;
  }): SaveResult {
    const run = this.opened.sqlite.transaction((): SaveResult => {
      const open = this.opened.sqlite
        .prepare(
          `SELECT id FROM proposals
           WHERE id = ? AND base_version_id IS ?
             AND NOT EXISTS (SELECT 1 FROM review_decisions WHERE review_decisions.proposal_id = proposals.id)`,
        )
        .get(input.proposalId, input.baseVersionId);
      if (!open) {
        return { ok: false, reason: "conflict" };
      }
      let versionId = input.baseVersionId;
      if (input.body !== null) {
        const saved = this.publish({
          articleId: input.articleId,
          baseVersionId: input.baseVersionId,
          body: input.body,
          decision: null,
        });
        if (!saved.ok) {
          return saved;
        }
        versionId = saved.versionId;
      }
      this.opened.sqlite
        .prepare("UPDATE proposals SET base_version_id = ?, proposed_body = ? WHERE id = ?")
        .run(versionId, input.proposedBody, input.proposalId);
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

  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: ReviewOutcome.Accept | ReviewOutcome.EditAndAccept;
    proposedBody: string;
  }): SaveResult {
    const run = this.opened.sqlite.transaction((): SaveResult => {
      const existing = this.opened.sqlite
        .prepare("SELECT id FROM review_decisions WHERE proposal_id = ?")
        .get(input.proposalId);
      if (existing) {
        return { ok: false, reason: "already_decided" };
      }
      const articleId = `kb-${randomUUID().slice(0, 8)}`;
      this.insertCurrent(articleId, input.title, "Boards", [], `https://help.taskflow.example/articles/${articleId}`, input.body, null);
      const article = this.getArticle(articleId);
      this.opened.db.insert(reviewDecisions).values({
        id: randomUUID(),
        proposalId: input.proposalId,
        outcome: input.outcome,
        reason: input.reason,
        keptBody: input.body,
        proposedBody: input.proposedBody,
      }).run();
      return { ok: true, versionId: article?.versionId ?? "" };
    });
    return run.immediate();
  }

  listRecentDecisions(limit: number): ReviewMemory[] {
    return this.opened.sqlite
      .prepare(
        `SELECT outcome, reason, proposed_body AS proposedBody, kept_body AS keptBody
         FROM review_decisions ORDER BY rowid DESC LIMIT ?`,
      )
      .all(limit) as ReviewMemory[];
  }

  recordGap(question: string): void {
    this.opened.sqlite
      .prepare("INSERT INTO knowledge_gaps (id, question, created_at) VALUES (?, ?, ?)")
      .run(randomUUID(), question, new Date().toISOString());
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
