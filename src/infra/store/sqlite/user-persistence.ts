import { randomUUID } from "node:crypto";
import type { SqlExecutor } from "../../db/sql-executor";
import type { AppUser } from "../article-store.types";

export class UserPersistence {
  constructor(private readonly db: SqlExecutor) {}

  userByToken(token: string): AppUser | null {
    const row = this.db
      .prepare("SELECT id, username, side, token FROM users WHERE token = ?")
      .get(token) as AppUser | undefined;
    return row ?? null;
  }

  userByUsername(username: string): AppUser | null {
    const row = this.db
      .prepare("SELECT id, username, side, token FROM users WHERE username = ? COLLATE NOCASE")
      .get(username) as AppUser | undefined;
    return row ?? null;
  }

  createUser(username: string, side: "admin" | "customer"): AppUser {
    const token = randomUUID();
    const saved = this.db
      .prepare("INSERT INTO users (username, side, token) VALUES (?, ?, ?)")
      .run(username, side, token);
    return { id: Number(saved.lastInsertRowid), username, side, token };
  }
}