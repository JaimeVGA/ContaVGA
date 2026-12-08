import type {
  BudgetAddition,
  Category,
  CategoryBreakdown,
  Expense,
  MonthSummary,
  SavingsMovement,
  WeekBudget,
  WeekSummary,
} from '../types/models';

export function roundMoney(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function buildCategoryBreakdown(
  expenses: Expense[],
  categories: Category[]
): CategoryBreakdown[] {
  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const grouped = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const expense of expenses) {
    grandTotal += expense.amount;
    const prev = grouped.get(expense.categoryId);
    if (prev) {
      prev.total += expense.amount;
      prev.count += 1;
    } else {
      grouped.set(expense.categoryId, { total: expense.amount, count: 1 });
    }
  }

  const breakdown: CategoryBreakdown[] = [];
  for (const [categoryId, agg] of grouped.entries()) {
    const cat = categoryMap.get(categoryId);
    const totalAmount = roundMoney(agg.total);
    const percentage =
      grandTotal > 0 ? roundMoney((agg.total / grandTotal) * 100) : 0;

    breakdown.push({
      categoryId,
      name: cat?.name ?? 'Sin categoría',
      icon: cat?.icon ?? 'pricetag-outline',
      color: cat?.color ?? '#9CA3AF',
      totalAmount,
      percentage,
      expenseCount: agg.count,
    });
  }

  breakdown.sort((a, b) => {
    if (b.totalAmount !== a.totalAmount) {
      return b.totalAmount - a.totalAmount;
    }
    return a.name.localeCompare(b.name);
  });

  return breakdown;
}

export function computeWeekSummary(
  weekId: string,
  weekBudget: WeekBudget | null,
  additions: BudgetAddition[],
  expenses: Expense[],
  categories: Category[]
): WeekSummary {
  const hasBudget = weekBudget !== null;
  const initialBudget = weekBudget ? roundMoney(weekBudget.initialBudget) : 0;
  const additionsTotal = roundMoney(
    additions
      .filter((a) => a.weekId === weekId)
      .reduce((sum, a) => sum + a.amount, 0)
  );
  const totalBudget = roundMoney(initialBudget + additionsTotal);

  const weekExpenses = expenses.filter((e) => e.weekId === weekId);
  const weeklySpent = roundMoney(
    weekExpenses
      .filter((e) => e.source === 'weekly')
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const savingsSpent = roundMoney(
    weekExpenses
      .filter((e) => e.source === 'savings')
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const totalSpent = roundMoney(weeklySpent + savingsSpent);
  const available = roundMoney(totalBudget - weeklySpent);
  const usedRatio =
    totalBudget > 0 ? weeklySpent / totalBudget : weeklySpent > 0 ? 1 : 0;
  const isOverspent = available < 0;
  const rolloverAmount = hasBudget ? Math.max(0, roundMoney(totalBudget - weeklySpent)) : 0;

  return {
    weekId,
    hasBudget,
    initialBudget,
    additionsTotal,
    totalBudget,
    weeklySpent,
    savingsSpent,
    totalSpent,
    available,
    usedRatio,
    isOverspent,
    rolloverAmount,
    isClosed: weekBudget?.isClosed ?? false,
    byCategory: buildCategoryBreakdown(weekExpenses, categories),
  };
}

export function computeMonthSummary(
  monthKey: string,
  weeks: WeekBudget[],
  additions: BudgetAddition[],
  expenses: Expense[],
  rollovers: SavingsMovement[],
  manualDeposits: SavingsMovement[],
  categories: Category[]
): MonthSummary {
  const monthWeeks = weeks.filter((w) => w.weekId.slice(0, 7) === monthKey);
  const monthWeekIds = new Set(monthWeeks.map((w) => w.weekId));

  const initialSum = monthWeeks.reduce((sum, w) => sum + w.initialBudget, 0);
  const additionsSum = additions
    .filter((a) => monthWeekIds.has(a.weekId))
    .reduce((sum, a) => sum + a.amount, 0);
  const totalBudgeted = roundMoney(initialSum + additionsSum);

  const monthExpenses = expenses.filter((e) => e.monthKey === monthKey);
  const weeklySpent = roundMoney(
    monthExpenses
      .filter((e) => e.source === 'weekly')
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const savingsSpent = roundMoney(
    monthExpenses
      .filter((e) => e.source === 'savings')
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const totalSpent = roundMoney(weeklySpent + savingsSpent);

  const rolledOverToSavings = roundMoney(
    rollovers
      .filter(
        (r) =>
          r.type === 'weekly_rollover' &&
          r.weekId !== null &&
          r.weekId.slice(0, 7) === monthKey
      )
      .reduce((sum, r) => sum + r.amount, 0)
  );

  const manualSavingsAdded = roundMoney(
    manualDeposits
      .filter(
        (d) =>
          d.type === 'manual_deposit' &&
          d.createdAt.slice(0, 7) === monthKey
      )
      .reduce((sum, d) => sum + d.amount, 0)
  );

  const totalAddedToSavings = roundMoney(rolledOverToSavings + manualSavingsAdded);

  return {
    monthKey,
    totalBudgeted,
    weeklySpent,
    savingsSpent,
    totalSpent,
    rolledOverToSavings,
    manualSavingsAdded,
    totalAddedToSavings,
    byCategory: buildCategoryBreakdown(monthExpenses, categories),
  };
}

export function computeSavingsBalance(
  movements: SavingsMovement[],
  savingsExpenses: Expense[]
): number {
  const inflows = movements.reduce((sum, m) => sum + m.amount, 0);
  const outflows = savingsExpenses
    .filter((e) => e.source === 'savings')
    .reduce((sum, e) => sum + e.amount, 0);
  return roundMoney(inflows - outflows);
}
