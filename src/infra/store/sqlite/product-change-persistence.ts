import type { OpenedDatabase } from "../../db/open";
import { ChangeSource, DraftStatus } from "../../../business/terms";
import type { ProductChange, ProductChangeList, ProductChangeListFilter } from "../article-store.types";
import { libraryLimit, productChangeOnly, pushLikeClause } from "./shared";

export class ProductChangePersistence {
  constructor(private readonly opened: OpenedDatabase) {}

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
    return this.productChangeRows("", [], "id").map((row) => productChangeOnly(row));
  }

  proposalCount(productChangeId: string): number {
    const row = this.opened.sqlite
      .prepare("SELECT count(*) AS count FROM proposals WHERE product_change_id = ?")
      .get(productChangeId) as { count: number };
    return row.count;
  }

  getProductChange(id: string): ProductChange | null {
    const row = this.productChangeRows("WHERE id = ?", [id], "id")[0];
    return row ? productChangeOnly(row) : null;
  }

  listProductChangePage(filter: ProductChangeListFilter = {}): ProductChangeList {
    const clauses: string[] = [];
    const values: string[] = [];
    pushLikeClause(clauses, values, "id", filter.id);
    pushLikeClause(clauses, values, "title", filter.title);
    pushLikeClause(clauses, values, "coalesce(published_at, '')", filter.publishedAt);
    pushLikeClause(clauses, values, "plans_affected", filter.plans);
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
    const changes = this.productChangeRows(where, values, "published_at DESC, id DESC", libraryLimit);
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

  noteRetry(id: string, userId: number): void {
    this.opened.sqlite.prepare("UPDATE product_changes SET retry_user_id = ? WHERE id = ?").run(userId, id);
  }

  private productChangeRows(where: string, values: Array<string | number>, orderBy: string, limit?: number): Array<ProductChange & { proposalCount: number }> {
    const sql = `SELECT id, source, title, change_type AS changeType, plans_affected AS plansAffected,
              description, published_at AS publishedAt, status,
              (SELECT count(*) FROM proposals WHERE proposals.product_change_id = product_changes.id) AS proposalCount,
              (SELECT username FROM users WHERE users.id = product_changes.user_id) AS username,
              (SELECT username FROM users WHERE users.id = product_changes.retry_user_id) AS retryUsername
       FROM product_changes ${where}
       ORDER BY ${orderBy}${limit === undefined ? "" : " LIMIT ?"}`;
    return this.opened.sqlite.prepare(sql).all(...(limit === undefined ? values : [...values, limit])) as Array<ProductChange & { proposalCount: number }>;
  }
}