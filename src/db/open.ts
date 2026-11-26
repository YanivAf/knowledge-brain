import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { schemaSql } from "./schema";

export type AppDatabase = BetterSQLite3Database<typeof schema>;

export type OpenedDatabase = {
  sqlite: Database.Database;
  db: AppDatabase;
};

export function openDatabase(path: string): OpenedDatabase {
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(schemaSql);
  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}
