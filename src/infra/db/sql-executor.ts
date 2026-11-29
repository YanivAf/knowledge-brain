import type Database from "better-sqlite3";

export type SqlRunResult = {
  changes: number;
  lastInsertRowid: number;
};

export type SqlStatement = {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): SqlRunResult;
};

/** The database operations a repository is allowed to use. SQLite implements this today. */
export interface SqlExecutor {
  prepare(sql: string): SqlStatement;
  exec(sql: string): void;
  transaction<T>(work: () => T): T;
}

export function sqliteExecutor(sqlite: Database.Database): SqlExecutor {
  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        get: (...params) => statement.get(...params),
        all: (...params) => statement.all(...params),
        run: (...params) => {
          const result = statement.run(...params);
          return { changes: result.changes, lastInsertRowid: Number(result.lastInsertRowid) };
        },
      };
    },
    exec(sql) {
      sqlite.exec(sql);
    },
    transaction(work) {
      return sqlite.transaction(work).immediate();
    },
  };
}
