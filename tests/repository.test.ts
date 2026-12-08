import { beforeEach, describe, expect, it } from 'vitest';
import { ContaRepository } from '../src/db/repository';
import { createNodeSqliteExecutor } from './sqliteHelper';

describe('ContaRepository (real SQLite)', () => {
  let repo: ContaRepository;

  beforeEach(async () => {
    const executor = createNodeSqliteExecutor();
    repo = new ContaRepository(executor);
    await repo.initialize();
  });

  it('seeds the 7 default categories in Spanish on first initialization', async () => {
    const categories = await repo.listCategories();
    expect(categories.map((c) => c.name)).toEqual([
      'Transporte',
      'Desayuno',
      'Despensa',
      'Comida',
      'Cenas',
      'Golosinas',
      'Salud',
    ]);
  });

  it('manages weekly budget, mid-week additions, and weekly vs savings expenses', async () => {
    await repo.setInitialBudget('2026-12-06', 1000);
    await repo.addBudgetAddition('2026-12-06', 250, 'Bono', '2026-12-08T10:00:00');

    await repo.addExpense({
      amount: 300,
      categoryId: 'cat-despensa',
      source: 'weekly',
      note: 'Fruta y verdura',
      spentAt: '2026-12-07T11:00:00',
    });

    await repo.addExpense({
      amount: 180,
      categoryId: 'cat-salud',
      source: 'savings',
      note: 'Farmacia',
      spentAt: '2026-12-09T18:30:00',
    });

    const summary = await repo.getWeekSummary('2026-12-06');
    expect(summary.totalBudget).toBe(1250);
    expect(summary.weeklySpent).toBe(300);
    expect(summary.savingsSpent).toBe(180);
    expect(summary.totalSpent).toBe(480);
    expect(summary.available).toBe(950); // Savings expense did not reduce weekly available

    const savingsBalance = await repo.getSavingsBalance();
    expect(savingsBalance).toBe(-180); // Allowed negative with no hard block
  });

  it('closes elapsed weeks automatically, transfers positive leftover to Ahorro, and transfers 0 when overspent', async () => {
    await repo.setInitialBudget('2026-11-29', 1000);
    await repo.addExpense({
      amount: 650,
      categoryId: 'cat-comida',
      source: 'weekly',
      note: null,
      spentAt: '2026-12-02T14:00:00',
    });

    await repo.setInitialBudget('2026-12-06', 800);
    await repo.addExpense({
      amount: 950,
      categoryId: 'cat-despensa',
      source: 'weekly',
      note: null,
      spentAt: '2026-12-10T16:00:00',
    });

    // Simulate opening the app on Sunday Dec 13, 2026
    const result = await repo.closeElapsedWeeks(new Date(2026, 11, 13, 9, 0, 0));
    expect(result.closedCount).toBe(2);
    expect(result.totalRolledOver).toBe(350);

    // Overspent week 2026-12-06 transferred 0 and did not deduct from the 350 Ahorro
    expect(await repo.getSavingsBalance()).toBe(350);

    // Running closeElapsedWeeks again is idempotent
    const secondRun = await repo.closeElapsedWeeks(new Date(2026, 11, 14, 9, 0, 0));
    expect(secondRun.closedCount).toBe(0);
    expect(await repo.getSavingsBalance()).toBe(350);
  });

  it('recalculates weekly_rollover when editing or deleting an expense in an already closed week', async () => {
    await repo.setInitialBudget('2026-11-29', 1000);
    const expense = await repo.addExpense({
      amount: 400,
      categoryId: 'cat-transporte',
      source: 'weekly',
      note: 'Gasolina',
      spentAt: '2026-12-01T08:00:00',
    });

    await repo.closeElapsedWeeks(new Date(2026, 11, 6, 10, 0, 0));
    expect(await repo.getSavingsBalance()).toBe(600);

    // Retroactively change expense from 400 to 550
    await repo.updateExpense(expense.id, {
      amount: 550,
      categoryId: 'cat-transporte',
      source: 'weekly',
      note: 'Gasolina + caseta',
      spentAt: '2026-12-01T08:00:00',
    });
    expect(await repo.getSavingsBalance()).toBe(450);

    // Retroactively delete the expense
    await repo.deleteExpense(expense.id);
    expect(await repo.getSavingsBalance()).toBe(1000);
  });

  it('archives categories with expenses and hard-deletes unused categories', async () => {
    const used = await repo.createCategory({ name: 'Café', icon: 'cafe', color: '#888888' });
    const unused = await repo.createCategory({ name: 'Temporal', icon: 'star', color: '#999999' });

    await repo.addExpense({
      amount: 55,
      categoryId: used.id,
      source: 'weekly',
      note: 'Latte',
      spentAt: '2026-12-07T09:00:00',
    });

    expect(await repo.deleteOrArchiveCategory(used.id)).toBe('archived');
    expect(await repo.deleteOrArchiveCategory(unused.id)).toBe('deleted');

    const active = await repo.listCategories(false);
    expect(active.find((c) => c.id === used.id)).toBeUndefined();
    expect(active.find((c) => c.id === unused.id)).toBeUndefined();

    const all = await repo.listCategories(true);
    expect(all.find((c) => c.id === used.id)?.isArchived).toBe(true);
    expect(all.find((c) => c.id === unused.id)).toBeUndefined();

    // Historical summary still displays the archived category cleanly
    const weekSummary = await repo.getWeekSummary('2026-12-06');
    expect(weekSummary.byCategory[0].name).toBe('Café');
  });

  it('aggregates monthly summaries accurately across weekly, savings, and rollover sources', async () => {
    await repo.setInitialBudget('2026-12-06', 1000);
    await repo.addExpense({
      amount: 250,
      categoryId: 'cat-comida',
      source: 'weekly',
      note: null,
      spentAt: '2026-12-07T14:00:00',
    });
    await repo.addExpense({
      amount: 100,
      categoryId: 'cat-golosinas',
      source: 'savings',
      note: 'Helado',
      spentAt: '2026-12-08T17:00:00',
    });
    await repo.addManualSavingsDeposit(500, 'Bono diciembre', '2026-12-05T12:00:00');
    await repo.closeElapsedWeeks(new Date(2026, 11, 13, 8, 0, 0));

    const month = await repo.getMonthSummary('2026-12');
    expect(month.totalBudgeted).toBe(1000);
    expect(month.weeklySpent).toBe(250);
    expect(month.savingsSpent).toBe(100);
    expect(month.totalSpent).toBe(350);
    expect(month.rolledOverToSavings).toBe(750);
    expect(month.manualSavingsAdded).toBe(500);
    expect(month.totalAddedToSavings).toBe(1250);
  });
});
