import * as SQLite from 'expo-sqlite';
import type { SqlExecutor, SqlParam } from './schema';

export async function openContaDatabase(): Promise<SqlExecutor> {
  const db = await SQLite.openDatabaseAsync('contavga.db');

  return {
    async exec(sql: string): Promise<void> {
      await db.execAsync(sql);
    },
    async run(sql: string, params: SqlParam[] = []) {
      const result = await db.runAsync(sql, params);
      return {
        lastInsertRowId: result.lastInsertRowId,
        changes: result.changes,
      };
    },
    async getFirst<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      return db.getFirstAsync<T>(sql, params);
    },
    async getAll<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      return db.getAllAsync<T>(sql, params);
    },
    async withTransaction(task: () => Promise<void>): Promise<void> {
      await db.withTransactionAsync(task);
    },
  };
}
