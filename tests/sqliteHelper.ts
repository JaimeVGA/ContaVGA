import { DatabaseSync } from 'node:sqlite';
import type { SqlExecutor, SqlParam } from '../src/db/schema';

export function createNodeSqliteExecutor(): SqlExecutor {
  const db = new DatabaseSync(':memory:');

  const executor: SqlExecutor = {
    async exec(sql: string): Promise<void> {
      db.exec(sql);
    },
    async run(sql: string, params: SqlParam[] = []) {
      const stmt = db.prepare(sql);
      const result = stmt.run(...params);
      return {
        lastInsertRowId: Number(result.lastInsertRowid),
        changes: Number(result.changes),
      };
    },
    async getFirst<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      const stmt = db.prepare(sql);
      const row = stmt.get(...params) as T | undefined;
      return row ?? null;
    },
    async getAll<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const stmt = db.prepare(sql);
      return stmt.all(...params) as T[];
    },
    async withTransaction(task: () => Promise<void>): Promise<void> {
      db.exec('BEGIN IMMEDIATE');
      try {
        await task();
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };

  return executor;
}
