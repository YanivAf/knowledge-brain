import { randomUUID } from "node:crypto";
import { ftsMatchQuery } from "../../../business/answers/retrieval-query";
import { archivedArticleBody } from "../../../business/proposals/archive.constants";
import { sectionsFromBody } from "../../../business/articles/sections";
import type { SqlExecutor } from "../../db/sql-executor";
import type {
  AcceptedProposal,
  ArticleDetail,
  ArticleList,
  ArticleListFilter,
  ArticleSummary,
  ManualEdit,
  ProvidedArticle,
  RetrievedSection,
  SaveResult,
  StoredVersion,
  VisitedArticle,
} from "../article-store.types";
import { libraryLimit, parseTagsField, pushLikeClause, VersionConflict } from "./shared";

export class ArticlePersistence {
  constructor(private readonly db: SqlExecutor) {}

  countArticles(): number {
    const row = this.db.prepare("SELECT count(*) AS count FROM articles").get() as { count: number };
    return row.count;
  }

  seedIfEmpty(provided: ProvidedArticle[]): number {
    return this.db.transaction(() => {
      if (this.countArticles() > 0) {
        return 0;
      }
      for (const article of provided) {
        this.insertCurrent(article.id, article.title, article.category, article.tags, article.url, article.body, null);
      }
      return provided.length;
    });
  }

  listCategories(): string[] {
    const rows = this.db
      .prepare("SELECT DISTINCT category FROM articles ORDER BY category COLLATE NOCASE")
      .all() as Array<{ category: string }>;
    return rows.map((row) => row.category);
  }

  listArticles(filter: ArticleListFilter = {}): ArticleList {
    const clauses: string[] = [];
    const values: string[] = [];
    pushLikeClause(clauses, values, "articles.id", filter.id);
    pushLikeClause(clauses, values, "articles.title", filter.title);
    pushLikeClause(clauses, values, "articles.tags", filter.tags);
    const category = filter.category?.trim();
    if (category) {
      clauses.push("articles.category = ? COLLATE NOCASE");
      values.push(category);
    }
    const live = filter.live ?? [];
    if (live.length === 1) {
      if (live[0] === "live") {
        clauses.push("article_versions.body != ?");
        values.push(archivedArticleBody);
      } else {
        clauses.push("article_versions.body = ?");
        values.push(archivedArticleBody);
      }
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const from = `FROM articles JOIN article_versions ON article_versions.id = articles.current_version_id`;
    const total = this.db
      .prepare(`SELECT count(*) AS count ${from} ${where}`)
      .get(...values) as { count: number };
    const articles = this.db
      .prepare(`SELECT articles.id AS id, articles.title AS title, articles.category AS category, articles.tags AS tags, article_versions.body AS body ${from} ${where} ORDER BY articles.id LIMIT ?`)
      .all(...values, libraryLimit) as Array<Omit<ArticleSummary, "tags"> & { tags: string; body: string }>;
    return {
      articles: articles.map((article) => ({
        id: article.id,
        title: article.title,
        category: article.category,
        tags: parseTagsField(article.tags),
        live: article.body !== archivedArticleBody,
      })),
      total: total.count,
    };
  }

  getArticle(id: string): ArticleDetail | null {
    const row = this.db
      .prepare(
        `SELECT articles.id AS id, articles.title AS title, articles.category AS category, articles.tags AS tags,
                articles.url AS url, articles.current_version_id AS versionId, article_versions.body AS body
         FROM articles
         INNER JOIN article_versions ON article_versions.id = articles.current_version_id
         WHERE articles.id = ?`,
      )
      .get(id) as (Omit<ArticleDetail, "tags"> & { tags: string }) | undefined;
    if (!row) {
      return null;
    }
    return { ...row, tags: parseTagsField(row.tags) };
  }

  versionBody(versionId: string): string | null {
    const row = this.db
      .prepare("SELECT body FROM article_versions WHERE id = ?")
      .get(versionId) as { body: string } | undefined;
    return row?.body ?? null;
  }

  versionFields(versionId: string): { category: string; tags: string[] } | null {
    const row = this.db
      .prepare("SELECT category, tags FROM article_versions WHERE id = ?")
      .get(versionId) as { category: string; tags: string } | undefined;
    if (!row) {
      return null;
    }
    return { category: row.category, tags: parseTagsField(row.tags) };
  }

  articleIdForVersion(versionId: string): string | null {
    const row = this.db
      .prepare("SELECT article_id AS articleId FROM article_versions WHERE id = ?")
      .get(versionId) as { articleId: string } | undefined;
    return row?.articleId ?? null;
  }

  publishedVersionId(baseVersionId: string | null, body: string): string | null {
    const row = baseVersionId === null
      ? this.db
        .prepare("SELECT id FROM article_versions WHERE previous_version_id IS NULL AND body = ?")
        .get(body) as { id: string } | undefined
      : this.db
        .prepare("SELECT id FROM article_versions WHERE previous_version_id = ? AND body = ?")
        .get(baseVersionId, body) as { id: string } | undefined;
    return row?.id ?? null;
  }

  listVersions(articleId: string): StoredVersion[] {
    return this.db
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
      title: proposal.title,
      body: proposal.body,
      decision: proposal,
      userId: proposal.userId ?? null,
    });
  }

  searchSections(query: string, limit: number, category?: string): RetrievedSection[] {
    const match = ftsMatchQuery(query);
    if (match.length === 0) {
      return [];
    }
    const narrowed = category?.trim() ?? "";
    return this.db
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
    const update = this.db.prepare("UPDATE articles SET visit_count = visit_count + 1 WHERE id = ?");
    this.db.transaction(() => {
      for (const id of ids) {
        update.run(id);
      }
    });
  }

  topVisitedArticles(): VisitedArticle[] {
    return this.db
      .prepare(
        `SELECT articles.id AS id, articles.title AS title, articles.url AS url, articles.visit_count AS visitCount
         FROM articles
         JOIN article_versions ON article_versions.id = articles.current_version_id
         WHERE article_versions.body != ?
         ORDER BY articles.visit_count DESC, articles.id ASC
         LIMIT 10`,
      )
      .all(archivedArticleBody) as VisitedArticle[];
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
    const rows = this.db.prepare("SELECT tags FROM articles").all() as Array<{ tags: string }>;
    const tags = new Set<string>();
    for (const row of rows) {
      for (const tag of parseTagsField(row.tags)) {
        if (tag.trim().length > 0) {
          tags.add(tag);
        }
      }
    }
    return [...tags].sort((left, right) => left.localeCompare(right));
  }

  insertCurrent(
    id: string,
    title: string,
    category: string,
    tags: string[],
    url: string,
    body: string,
    previousVersionId: string | null,
    userId: number | null = null,
  ): void {
    this.db.transaction(() => {
      const versionId = randomUUID();
      const tagText = JSON.stringify(tags);
      this.db
        .prepare(
          `INSERT INTO article_versions (id, article_id, body, category, tags, created_at, previous_version_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(versionId, id, body, category, tagText, new Date().toISOString(), previousVersionId, userId);
      this.db
        .prepare(
          `INSERT INTO articles (id, title, category, tags, url, current_version_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(id, title, category, tagText, url, versionId);
      this.replaceSections(id, versionId, title, category, tagText, body);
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
    try {
      return this.db.transaction((): SaveResult => {
      const current = this.db
        .prepare("SELECT title, category, tags, current_version_id AS currentVersionId FROM articles WHERE id = ?")
        .get(input.articleId) as { title: string; category: string; tags: string; currentVersionId: string } | undefined;
      if (!current) {
        return { ok: false, reason: "missing" };
      }
      if (current.currentVersionId !== input.baseVersionId) {
        return { ok: false, reason: "conflict" };
      }
      if (input.decision) {
        const existing = this.db
          .prepare("SELECT id FROM review_decisions WHERE proposal_id = ?")
          .get(input.decision.proposalId);
        if (existing) {
          return { ok: false, reason: "already_decided" };
        }
      }
      const versionId = randomUUID();
      const title = input.title ?? current.title;
      const category = input.category ?? current.category;
      const tags = input.tags ?? current.tags;
      this.db
        .prepare(
          `INSERT INTO article_versions (id, article_id, body, category, tags, created_at, previous_version_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(versionId, input.articleId, input.body, category, tags, new Date().toISOString(), current.currentVersionId, input.userId);
      const updated = this.db
        .prepare(
          `UPDATE articles SET current_version_id = ?, title = ?, category = ?, tags = ?
           WHERE id = ? AND current_version_id = ?`,
        )
        .run(versionId, title, category, tags, input.articleId, input.baseVersionId);
      if (updated.changes !== 1) {
        throw new VersionConflict();
      }
      this.replaceSections(input.articleId, versionId, title, category, tags, input.body);
      if (input.decision) {
        this.db
          .prepare(
            `INSERT INTO review_decisions (id, proposal_id, outcome, reason, kept_body, proposed_body, user_id)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(randomUUID(), input.decision.proposalId, input.decision.outcome, input.decision.reason, input.body, input.decision.proposedBody, input.userId);
      }
      return { ok: true, versionId };
    });
    } catch (error) {
      if (error instanceof VersionConflict) {
        return { ok: false, reason: "conflict" };
      }
      throw error;
    }
  }

  private replaceSections(
    articleId: string,
    versionId: string,
    title: string,
    category: string,
    tags: string,
    body: string,
  ): void {
    this.db.prepare("DELETE FROM sections_fts WHERE article_id = ?").run(articleId);
    for (const draft of sectionsFromBody(title, body)) {
      this.db
        .prepare(
          `INSERT INTO sections_fts (section_id, article_id, version_id, heading, text, title, category, tags)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(randomUUID(), articleId, versionId, draft.heading, draft.text, title, category, tags);
    }
  }
}