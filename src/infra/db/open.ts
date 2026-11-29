import Database from "better-sqlite3";
import { schemaSql } from "./schema";
import { sqliteExecutor, type SqlExecutor } from "./sql-executor";

export function openDatabase(path: string): SqlExecutor {
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(schemaSql);
  rememberVersionFields(sqlite);
  rememberProposalNotes(sqlite);
  return sqliteExecutor(sqlite);
}

function rememberVersionFields(sqlite: Database.Database): void {
  const names = new Set(
    (sqlite.prepare("PRAGMA table_info(article_versions)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!names.has("category")) {
    sqlite.exec("ALTER TABLE article_versions ADD COLUMN category TEXT NOT NULL DEFAULT ''");
    sqlite.exec(
      `UPDATE article_versions SET category = (
         SELECT articles.category FROM articles WHERE articles.id = article_versions.article_id
       )`,
    );
  }
  if (!names.has("tags")) {
    sqlite.exec("ALTER TABLE article_versions ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'");
    sqlite.exec(
      `UPDATE article_versions SET tags = (
         SELECT articles.tags FROM articles WHERE articles.id = article_versions.article_id
       )`,
    );
  }
}

function rememberProposalNotes(sqlite: Database.Database): void {
  const names = new Set(
    (sqlite.prepare("PRAGMA table_info(proposals)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!names.has("reviewer_notes")) {
    sqlite.exec("ALTER TABLE proposals ADD COLUMN reviewer_notes TEXT");
  }
  if (!names.has("reviewer_user_id")) {
    sqlite.exec("ALTER TABLE proposals ADD COLUMN reviewer_user_id INTEGER REFERENCES users(id)");
  }
}
