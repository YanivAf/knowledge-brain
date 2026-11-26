import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, asc, eq } from "drizzle-orm";
import { log } from "../log";
import { sectionsFromBody } from "../sections";
import { articleVersions, articles, reviewDecisions, sections } from "../db/schema";
import { openDatabase, type OpenedDatabase } from "../db/open";
import type {
  AcceptedProposal,
  ArticleDetail,
  ArticleStore,
  ArticleSummary,
  ManualEdit,
  ProductChange,
  ProposalRecord,
  ProvidedArticle,
  RetrievedSection,
  ReviewMemory,
  SaveResult,
  StoredVersion,
} from "./article-store";

const listLimit = 50;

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

  listArticles(query?: string): ArticleSummary[] {
    const trimmed = query?.trim();
    if (!trimmed) {
      return this.opened.db
        .select({ id: articles.id, title: articles.title, category: articles.category })
        .from(articles)
        .orderBy(asc(articles.id))
        .limit(listLimit)
        .all();
    }
    const match = ftsQuery(trimmed);
    const rows = this.opened.sqlite
      .prepare(
        `SELECT article_id AS id, title, category
         FROM sections_fts
         WHERE sections_fts MATCH ?
         ORDER BY rank
         LIMIT ?`,
      )
      .all(match, listLimit) as ArticleSummary[];
    const seen = new Set<string>();
    return rows.filter((row) => {
      if (seen.has(row.id)) {
        return false;
      }
      seen.add(row.id);
      return true;
    });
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
      const updated = this.opened.db
        .update(articles)
        .set({ currentVersionId: versionId })
        .where(and(eq(articles.id, input.articleId), eq(articles.currentVersionId, input.baseVersionId)))
        .run();
      if (updated.changes !== 1) {
        throw new VersionConflict();
      }
      this.replaceSections(input.articleId, versionId, current.title, current.category, current.tags, input.body);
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
         VALUES (?, ?, ?, ?, ?, ?, ?, 'received')`,
      )
      .run(
        change.id,
        change.source,
        change.title,
        change.changeType,
        change.plansAffected,
        change.description,
        change.publishedAt,
      );
    return result.changes === 1;
  }

  listProductChanges(): ProductChange[] {
    const rows = this.opened.sqlite
      .prepare(
        `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
                description, published_at AS publishedAt, status
         FROM product_changes ORDER BY id`,
      )
      .all() as ProductChange[];
    return rows;
  }

  claimProductChange(id: string): boolean {
    const result = this.opened.sqlite
      .prepare(
        `UPDATE product_changes SET status = 'proposing'
         WHERE id = ? AND status IN ('received', 'failed')`,
      )
      .run(id);
    return result.changes === 1;
  }

  markProductChange(id: string, status: "proposed" | "failed"): void {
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

  getProposal(id: string): (ProposalRecord & { currentVersionId: string | null; currentBody: string | null }) | null {
    return (
      this.opened.sqlite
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
           WHERE proposals.id = ? AND review_decisions.id IS NULL`,
        )
        .get(id) as (ProposalRecord & { currentVersionId: string | null; currentBody: string | null }) | undefined
    ) ?? null;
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
           VALUES (?, ?, 'reject', ?, NULL, ?)`,
        )
        .run(randomUUID(), proposalId, reason, proposedBody);
      return { ok: true, versionId: "" };
    });
    return run.immediate();
  }

  publishNewArticle(input: {
    proposalId: string;
    title: string;
    body: string;
    reason: string | null;
    outcome: "accept" | "edit_and_accept";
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

function ftsQuery(query: string): string {
  const terms = query
    .replaceAll('"', " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 0);
  if (terms.length === 0) {
    return '""';
  }
  return terms.map((term) => `"${term.replaceAll('"', "")}"`).join(" ");
}

const stopWords = new Set(["a", "an", "the", "is", "are", "to", "of", "on", "in", "for", "and", "or", "how", "do", "i", "what", "can", "my", "me", "does", "with", "when", "where"]);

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
