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
