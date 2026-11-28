import type { OpenedDatabase } from "../../db/open";
import type { LearningOutcome, LearningOverride, SaveResult } from "../article-store.types";
import { storedSignal } from "./shared";

export class LearningPersistence {
  constructor(private readonly opened: OpenedDatabase) {}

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
}