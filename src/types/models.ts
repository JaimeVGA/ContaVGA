export type ExpenseSource = 'weekly' | 'savings';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentKey =
  | 'emerald'
  | 'slateBlue'
  | 'terracotta'
  | 'lavender'
  | 'monochrome';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
  isArchived: boolean;
}

export interface WeekBudget {
  weekId: string;
  initialBudget: number;
  isClosed: boolean;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetAddition {
  id: string;
  weekId: string;
  amount: number;
  note: string | null;
  createdAt: string;
}

export interface Expense {
  id: string;
  amount: number;
  categoryId: string;
  source: ExpenseSource;
  note: string | null;
  spentAt: string;
  weekId: string;
  monthKey: string;
  createdAt: string;
}

export type SavingsMovementType = 'weekly_rollover' | 'manual_deposit';

export interface SavingsMovement {
  id: string;
  type: SavingsMovementType;
  amount: number;
  weekId: string | null;
  note: string | null;
  createdAt: string;
}

export interface SavingsLedgerEntry {
  id: string;
  kind: 'weekly_rollover' | 'manual_deposit' | 'savings_expense';
  amount: number;
  title: string;
  subtitle: string | null;
  occurredAt: string;
  weekId: string | null;
  sourceId: string;
}

export interface AppSettings {
  themeMode: ThemeMode;
  accentKey: AccentKey;
}

export interface CategoryBreakdown {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  totalAmount: number;
  percentage: number;
  expenseCount: number;
}

export interface WeekSummary {
  weekId: string;
  hasBudget: boolean;
  initialBudget: number;
  additionsTotal: number;
  totalBudget: number;
  weeklySpent: number;
  savingsSpent: number;
  totalSpent: number;
  available: number;
  usedRatio: number;
  isOverspent: boolean;
  rolloverAmount: number;
  isClosed: boolean;
  byCategory: CategoryBreakdown[];
}

export interface MonthSummary {
  monthKey: string;
  totalBudgeted: number;
  weeklySpent: number;
  savingsSpent: number;
  totalSpent: number;
  rolledOverToSavings: number;
  manualSavingsAdded: number;
  totalAddedToSavings: number;
  byCategory: CategoryBreakdown[];
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  app: 'ContaVGA';
  data: {
    categories: Category[];
    weeks: WeekBudget[];
    budgetAdditions: BudgetAddition[];
    expenses: Expense[];
    savingsMovements: SavingsMovement[];
    settings: AppSettings;
  };
}
