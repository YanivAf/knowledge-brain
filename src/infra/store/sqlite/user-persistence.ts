import { randomUUID } from "node:crypto";
import type { OpenedDatabase } from "../../db/open";
import type { AppUser } from "../article-store.types";

export class UserPersistence {
  constructor(private readonly opened: OpenedDatabase) {}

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
}