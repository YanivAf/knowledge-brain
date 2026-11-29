import { randomUUID } from "node:crypto";
import type { SqlExecutor } from "../../db/sql-executor";
import { ProposalAction, ProposalListState, ReviewOutcome } from "../../../business/terms";
import type {
  ProposalList,
  ProposalListFilter,
  ProposalRecord,
  ProposalSummary,
  ReviewedProposal,
  SaveResult,
} from "../article-store.types";
import { categoryForNewArticle, helpArticleUrl, libraryLimit, pushLikeClause, reviewOutcome } from "./shared";
import type { ArticlePersistence } from "./article-persistence";

export class ProposalPersistence {
  constructor(
    private readonly db: SqlExecutor,
    private readonly articles: ArticlePersistence,
  ) {}

  saveProposals(records: Array<Omit<ProposalRecord, "id">>): number {
    const insert = this.db.prepare(
      `INSERT OR IGNORE INTO proposals
       (id, product_change_id, article_id, title, action, why, proposed_body, base_version_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    let saved = 0;
    this.db.transaction(() => {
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
    return saved;
  }

  listReviewProposals(filter: ProposalListFilter = {}): ProposalList {
    const clauses: string[] = [];
    const values: string[] = [];
    pushLikeClause(clauses, values, "proposals.id", filter.proposalId);
    pushLikeClause(clauses, values, "proposals.why", filter.title);
    pushLikeClause(clauses, values, "coalesce(proposals.article_id, '')", filter.articleId);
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
    pushLikeClause(clauses, values, "proposals.product_change_id", filter.productChangeId);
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
    const total = this.db
      .prepare(`SELECT count(*) AS count ${from} ${where}`)
      .get(...values) as { count: number };
    const rows = this.db
      .prepare(
        `SELECT proposals.id AS id, proposals.product_change_id AS productChangeId,
                proposals.article_id AS articleId, proposals.title AS title, proposals.why AS why, proposals.action AS action,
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
    const row = this.db
      .prepare(
        `SELECT proposals.id AS id, proposals.product_change_id AS productChangeId,
                proposals.article_id AS articleId, proposals.title AS title, articles.title AS articleTitle, proposals.action AS action,
                proposals.why AS why, proposals.proposed_body AS proposedBody,
                proposals.base_version_id AS baseVersionId,
                articles.current_version_id AS currentVersionId, article_versions.body AS currentBody,
                review_decisions.outcome AS outcome, review_decisions.reason AS reason,
                review_decisions.kept_body AS keptBody, review_decisions.proposed_body AS submittedBody,
                (SELECT username FROM users WHERE users.id = review_decisions.user_id) AS username,
                proposals.reviewer_notes AS notes,
                (SELECT username FROM users WHERE users.id = proposals.reviewer_user_id) AS notesUsername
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
        notes: string | null;
        notesUsername: string | null;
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
      articleTitle: row.articleTitle,
      action: row.action,
      why: row.why,
      proposedBody: row.proposedBody,
      baseVersionId: row.baseVersionId,
      currentVersionId: row.currentVersionId,
      currentBody: row.currentBody,
      decision: outcome
        ? { outcome, reason: row.reason, keptBody: row.keptBody, proposedBody: row.submittedBody, username: row.username }
        : null,
      notes: row.notes,
      notesUsername: row.notesUsername,
    };
  }

  saveProposalNotes(proposalId: string, notes: string, userId?: number): SaveResult {
    return this.db.transaction((): SaveResult => {
      const row = this.db
        .prepare(
          `SELECT proposals.id AS id, review_decisions.id AS decisionId
           FROM proposals
           LEFT JOIN review_decisions ON review_decisions.proposal_id = proposals.id
           WHERE proposals.id = ?`,
        )
        .get(proposalId) as { id: string; decisionId: string | null } | undefined;
      if (!row) {
        return { ok: false, reason: "missing" };
      }
      if (row.decisionId) {
        return { ok: false, reason: "already_decided" };
      }
      const saved = this.db
        .prepare("UPDATE proposals SET reviewer_notes = ?, reviewer_user_id = ? WHERE id = ?")
        .run(notes, userId ?? null, proposalId);
      return saved.changes === 1 ? { ok: true, versionId: proposalId } : { ok: false, reason: "missing" };
    });
  }

  rejectProposal(proposalId: string, reason: string | null, proposedBody: string, userId?: number): SaveResult {
    return this.db.transaction((): SaveResult => {
      const existing = this.db
        .prepare("SELECT id FROM review_decisions WHERE proposal_id = ?")
        .get(proposalId);
      if (existing) {
        return { ok: false, reason: "already_decided" };
      }
      const proposal = this.db.prepare("SELECT id FROM proposals WHERE id = ?").get(proposalId);
      if (!proposal) {
        return { ok: false, reason: "missing" };
      }
      this.db
        .prepare(
          `INSERT INTO review_decisions (id, proposal_id, outcome, reason, kept_body, proposed_body, user_id)
           VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        )
        .run(randomUUID(), proposalId, ReviewOutcome.Reject, reason, proposedBody, userId ?? null);
      return { ok: true, versionId: "" };
    });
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
    return this.db.transaction((): SaveResult => {
      const existing = this.db
        .prepare("SELECT id FROM review_decisions WHERE proposal_id = ?")
        .get(input.proposalId);
      if (existing) {
        return { ok: false, reason: "already_decided" };
      }
      const articleId = `kb-${randomUUID().slice(0, 8)}`;
      this.articles.insertCurrent(
        articleId,
        input.title,
        categoryForNewArticle(input.title, input.body),
        [],
        helpArticleUrl(articleId, input.title),
        input.body,
        null,
        input.userId ?? null,
      );
      const article = this.articles.getArticle(articleId);
      this.db
        .prepare(
          `INSERT INTO review_decisions (id, proposal_id, outcome, reason, kept_body, proposed_body, user_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(randomUUID(), input.proposalId, input.outcome, input.reason, input.body, input.proposedBody, input.userId ?? null);
      return { ok: true, versionId: article?.versionId ?? "" };
    });
  }
}