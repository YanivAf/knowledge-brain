import Database from "better-sqlite3";
import { schemaSql } from "./schema";

export type OpenedDatabase = {
  sqlite: Database.Database;
};

export function openDatabase(path: string): OpenedDatabase {
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(schemaSql);
  return { sqlite };
}
