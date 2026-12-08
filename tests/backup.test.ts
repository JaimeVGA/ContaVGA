import { beforeEach, describe, expect, it } from 'vitest';
import {
  exportBackupData,
  importBackupData,
  validateBackupPayload,
} from '../src/db/backup';
import { ContaRepository } from '../src/db/repository';
import type { SqlExecutor } from '../src/db/schema';
import { createNodeSqliteExecutor } from './sqliteHelper';

describe('JSON Backup export, validation, and atomic restore', () => {
  let dbA: SqlExecutor;
  let repoA: ContaRepository;

  beforeEach(async () => {
    dbA = createNodeSqliteExecutor();
    repoA = new ContaRepository(dbA);
    await repoA.initialize();
  });

  it('exports and restores all tables, categories, weeks, additions, expenses, savings, and settings identically', async () => {
    await repoA.updateSettings({ themeMode: 'dark', accentKey: 'terracotta' });
    const customCat = await repoA.createCategory({ name: 'Café', icon: 'cafe', color: '#A16207' });
    await repoA.setInitialBudget('2026-12-06', 1200);
    await repoA.addBudgetAddition('2026-12-06', 300, 'Extra', '2026-12-08T12:00:00');
    await repoA.addExpense({
      amount: 420,
      categoryId: customCat.id,
      source: 'weekly',
      note: 'Desayunos',
      spentAt: '2026-12-07T09:00:00',
    });
    await repoA.addManualSavingsDeposit(800, 'Fondo inicial', '2026-12-06T08:00:00');
    await repoA.addExpense({
      amount: 150,
      categoryId: 'cat-salud',
      source: 'savings',
      note: 'Vitaminas',
      spentAt: '2026-12-09T11:00:00',
    });

    const payload = await exportBackupData(dbA);
    const jsonString = JSON.stringify(payload);
    const parsed = validateBackupPayload(JSON.parse(jsonString));

    // Restore into a completely separate DB that already had different data
    const dbB = createNodeSqliteExecutor();
    const repoB = new ContaRepository(dbB);
    await repoB.initialize();
    await repoB.setInitialBudget('2026-11-29', 9999);

    await importBackupData(dbB, parsed);

    const restoredSettings = await repoB.getSettings();
    expect(restoredSettings).toEqual({ themeMode: 'dark', accentKey: 'terracotta' });
    expect(await repoB.getWeek('2026-11-29')).toBeNull();
    const restoredWeek = await repoB.getWeekSummary('2026-12-06');
    expect(restoredWeek.totalBudget).toBe(1500);
    expect(restoredWeek.weeklySpent).toBe(420);
    expect(restoredWeek.savingsSpent).toBe(150);
    expect(await repoB.getSavingsBalance()).toBe(650);
  });

  it('rejects malformed or unsupported backup payloads without mutating existing DB rows', async () => {
    await repoA.setInitialBudget('2026-12-06', 1500);
    await repoA.addExpense({
      amount: 100,
      categoryId: 'cat-transporte',
      source: 'weekly',
      note: 'Metro',
      spentAt: '2026-12-07T08:30:00',
    });

    expect(() => validateBackupPayload(null)).toThrow();
    expect(() => validateBackupPayload({ version: 99, app: 'ContaVGA', data: {} })).toThrow();
    expect(() =>
      validateBackupPayload({
        version: 1,
        app: 'OtherApp',
        exportedAt: '2026-12-07T10:00:00',
        data: {
          categories: [],
          weeks: [],
          budgetAdditions: [],
          expenses: [],
          savingsMovements: [],
          settings: { themeMode: 'light', accentKey: 'emerald' },
        },
      })
    ).toThrow();

    await expect(
      importBackupData(dbA, { version: 2 } as unknown as Parameters<typeof importBackupData>[1])
    ).rejects.toThrow();

    // Existing DB remains intact
    const week = await repoA.getWeekSummary('2026-12-06');
    expect(week.totalBudget).toBe(1500);
    expect(week.weeklySpent).toBe(100);
  });
});
