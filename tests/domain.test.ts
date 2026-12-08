import { describe, expect, it } from 'vitest';
import {
  addMonths,
  addWeeks,
  formatCurrency,
  formatLocalDate,
  formatMonthLabel,
  formatWeekRangeLabel,
  getMonthKey,
  getWeekEndSaturday,
  getWeekStartSunday,
  parseLocalDate,
} from '../src/domain/dates';
import {
  computeMonthSummary,
  computeSavingsBalance,
  computeWeekSummary,
} from '../src/domain/calculations';
import type {
  BudgetAddition,
  Category,
  Expense,
  SavingsMovement,
  WeekBudget,
} from '../src/types/models';

const CATEGORIES: Category[] = [
  { id: 'transporte', name: 'Transporte', icon: 'bus-outline', color: '#4F8EF7', sortOrder: 1, isArchived: false },
  { id: 'desayuno', name: 'Desayuno', icon: 'cafe-outline', color: '#F59E0B', sortOrder: 2, isArchived: false },
  { id: 'comida', name: 'Comida', icon: 'restaurant-outline', color: '#10B981', sortOrder: 3, isArchived: false },
];

describe('dates utilities (Sunday to Saturday local time)', () => {
  it('maps Sunday 00:05 and Saturday 23:55 of the same week to identical local weekId', () => {
    const sundayMorning = new Date(2026, 11, 6, 0, 5, 0); // Sun Dec 6, 2026 00:05 local
    const saturdayNight = new Date(2026, 11, 12, 23, 55, 0); // Sat Dec 12, 2026 23:55 local
    const nextSunday = new Date(2026, 11, 13, 0, 1, 0); // Sun Dec 13, 2026 00:01 local

    expect(getWeekStartSunday(sundayMorning)).toBe('2026-12-06');
    expect(getWeekStartSunday(saturdayNight)).toBe('2026-12-06');
    expect(getWeekEndSaturday('2026-12-06')).toBe('2026-12-12');
    expect(getWeekStartSunday(nextSunday)).toBe('2026-12-13');
  });

  it('handles month and year boundary weeks accurately', () => {
    const tuesdayDec1 = new Date(2026, 11, 1, 14, 0, 0); // Tue Dec 1, 2026 -> Sun Nov 29
    expect(getWeekStartSunday(tuesdayDec1)).toBe('2026-11-29');
    expect(getWeekEndSaturday('2026-11-29')).toBe('2026-12-05');
    expect(addWeeks('2026-11-29', 1)).toBe('2026-12-06');
    expect(addWeeks('2026-12-06', -1)).toBe('2026-11-29');
  });

  it('formats and navigates months and local dates safely', () => {
    const parsed = parseLocalDate('2026-03-01');
    expect(formatLocalDate(parsed)).toBe('2026-03-01');
    expect(getMonthKey(parsed)).toBe('2026-03');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(formatWeekRangeLabel('2026-12-06')).toContain('6');
    expect(formatMonthLabel('2026-12').toLowerCase()).toContain('diciembre');
    expect(formatCurrency(1500)).toBe('$1,500');
    expect(formatCurrency(125.5)).toBe('$125.50');
    expect(formatCurrency(-45)).toBe('-$45');
  });
});

describe('financial calculations', () => {
  const week: WeekBudget = {
    weekId: '2026-12-06',
    initialBudget: 1000,
    isClosed: false,
    closedAt: null,
    createdAt: '2026-12-06T10:00:00',
    updatedAt: '2026-12-06T10:00:00',
  };

  const additions: BudgetAddition[] = [
    { id: 'a1', weekId: '2026-12-06', amount: 250, note: 'Extra', createdAt: '2026-12-08T12:00:00' },
  ];

  it('computes weekly summary and isolates savings-funded expenses from available weekly budget', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        amount: 400,
        categoryId: 'comida',
        source: 'weekly',
        note: 'Super',
        spentAt: '2026-12-07T13:00:00',
        weekId: '2026-12-06',
        monthKey: '2026-12',
        createdAt: '2026-12-07T13:00:00',
      },
      {
        id: 'e2',
        amount: 300,
        categoryId: 'transporte',
        source: 'savings',
        note: 'Boleto especial',
        spentAt: '2026-12-08T15:00:00',
        weekId: '2026-12-06',
        monthKey: '2026-12',
        createdAt: '2026-12-08T15:00:00',
      },
    ];

    const summary = computeWeekSummary('2026-12-06', week, additions, expenses, CATEGORIES);
    expect(summary.totalBudget).toBe(1250);
    expect(summary.weeklySpent).toBe(400);
    expect(summary.savingsSpent).toBe(300);
    expect(summary.totalSpent).toBe(700);
    expect(summary.available).toBe(850);
    expect(summary.rolloverAmount).toBe(850);
    expect(summary.isOverspent).toBe(false);
    expect(summary.byCategory).toHaveLength(2);
    expect(summary.byCategory[0].categoryId).toBe('comida');
    expect(summary.byCategory[0].percentage).toBeCloseTo(57.14, 1);
  });

  it('produces 0 rollover when weekly spending exceeds total budget', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        amount: 1400,
        categoryId: 'comida',
        source: 'weekly',
        note: null,
        spentAt: '2026-12-07T13:00:00',
        weekId: '2026-12-06',
        monthKey: '2026-12',
        createdAt: '2026-12-07T13:00:00',
      },
    ];

    const summary = computeWeekSummary('2026-12-06', week, [], expenses, CATEGORIES);
    expect(summary.available).toBe(-400);
    expect(summary.isOverspent).toBe(true);
    expect(summary.rolloverAmount).toBe(0);
  });

  it('computes monthly summary attributing boundary weeks by weekId and combining expenses', () => {
    const decWeek: WeekBudget = {
      weekId: '2026-12-06',
      initialBudget: 1000,
      isClosed: true,
      closedAt: '2026-12-13T00:00:00',
      createdAt: '2026-12-06T09:00:00',
      updatedAt: '2026-12-06T09:00:00',
    };
    const novBoundaryWeek: WeekBudget = {
      weekId: '2026-11-29',
      initialBudget: 800,
      isClosed: true,
      closedAt: '2026-12-06T00:00:00',
      createdAt: '2026-11-29T09:00:00',
      updatedAt: '2026-11-29T09:00:00',
    };

    const decExpenses: Expense[] = [
      {
        id: 'e1',
        amount: 200,
        categoryId: 'desayuno',
        source: 'weekly',
        note: null,
        spentAt: '2026-12-01T09:00:00',
        weekId: '2026-11-29',
        monthKey: '2026-12',
        createdAt: '2026-12-01T09:00:00',
      },
      {
        id: 'e2',
        amount: 500,
        categoryId: 'comida',
        source: 'weekly',
        note: null,
        spentAt: '2026-12-07T14:00:00',
        weekId: '2026-12-06',
        monthKey: '2026-12',
        createdAt: '2026-12-07T14:00:00',
      },
      {
        id: 'e3',
        amount: 150,
        categoryId: 'transporte',
        source: 'savings',
        note: null,
        spentAt: '2026-12-10T18:00:00',
        weekId: '2026-12-06',
        monthKey: '2026-12',
        createdAt: '2026-12-10T18:00:00',
      },
    ];

    const rollovers: SavingsMovement[] = [
      { id: 'r-nov', type: 'weekly_rollover', amount: 600, weekId: '2026-11-29', note: null, createdAt: '2026-12-06T00:00:00' },
      { id: 'r-dec', type: 'weekly_rollover', amount: 500, weekId: '2026-12-06', note: null, createdAt: '2026-12-13T00:00:00' },
    ];
    const manualDeposits: SavingsMovement[] = [
      { id: 'm1', type: 'manual_deposit', amount: 250, weekId: null, note: 'Aguinaldo', createdAt: '2026-12-15T12:00:00' },
    ];

    const summary = computeMonthSummary(
      '2026-12',
      [novBoundaryWeek, decWeek],
      additions,
      decExpenses,
      rollovers,
      manualDeposits,
      CATEGORIES
    );

    expect(summary.totalBudgeted).toBe(1250); // Only 2026-12-06 (1000 + 250); 2026-11-29 belongs to November
    expect(summary.weeklySpent).toBe(700);
    expect(summary.savingsSpent).toBe(150);
    expect(summary.totalSpent).toBe(850);
    expect(summary.rolledOverToSavings).toBe(500);
    expect(summary.manualSavingsAdded).toBe(250);
    expect(summary.totalAddedToSavings).toBe(750);
  });

  it('computes savings balance allowing negative values without hard block', () => {
    const movements: SavingsMovement[] = [
      { id: 'm1', type: 'weekly_rollover', amount: 100, weekId: '2026-12-06', note: null, createdAt: '2026-12-13T00:00:00' },
    ];
    const savingsExpenses: Expense[] = [
      {
        id: 'e1',
        amount: 250,
        categoryId: 'comida',
        source: 'savings',
        note: null,
        spentAt: '2026-12-14T12:00:00',
        weekId: '2026-12-13',
        monthKey: '2026-12',
        createdAt: '2026-12-14T12:00:00',
      },
    ];
    expect(computeSavingsBalance(movements, savingsExpenses)).toBe(-150);
  });
});
