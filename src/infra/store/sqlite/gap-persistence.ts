import { randomUUID } from "node:crypto";
import type { SqlExecutor } from "../../db/sql-executor";
import { GapKind, GapStatus } from "../../../business/terms";
import type { KnowledgeGapRecord, SaveResult } from "../article-store.types";

export class GapPersistence {
  constructor(private readonly db: SqlExecutor) {}

  recordGap(question: string, kind: GapKind, userId?: number): void {
    this.db.transaction(() => {
      const existing = this.db
        .prepare("SELECT id FROM knowledge_gaps WHERE question = ? AND kind = ? AND status = ?")
        .get(question, kind, GapStatus.Open);
      if (existing) {
        return;
      }
      this.db
        .prepare("INSERT INTO knowledge_gaps (id, question, created_at, status, kind, user_id) VALUES (?, ?, ?, ?, ?, ?)")
        .run(randomUUID(), question, new Date().toISOString(), GapStatus.Open, kind, userId ?? null);
    });
  }

  listGaps(): KnowledgeGapRecord[] {
    return this.db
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
    const saved = this.db
      .prepare("UPDATE knowledge_gaps SET status = ?, status_user_id = ? WHERE id = ? AND status = ?")
      .run(status, status === GapStatus.Open ? null : userId ?? null, id, shown);
    return saved.changes === 1 ? { ok: true, versionId: id } : { ok: false, reason: "conflict" };
  }
}