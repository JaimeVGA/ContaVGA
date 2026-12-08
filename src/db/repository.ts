import {
  computeMonthSummary,
  computeSavingsBalance,
  computeWeekSummary,
  roundMoney,
} from '../domain/calculations';
import {
  formatLocalDateTime,
  formatWeekRangeLabel,
  getMonthKey,
  getWeekStartSunday,
  parseLocalDateTime,
} from '../domain/dates';
import type {
  AccentKey,
  AppSettings,
  BackupPayload,
  BudgetAddition,
  Category,
  Expense,
  ExpenseSource,
  MonthSummary,
  SavingsLedgerEntry,
  SavingsMovement,
  ThemeMode,
  WeekBudget,
  WeekSummary,
} from '../types/models';
import {
  exportBackupData,
  importBackupData,
  validateBackupPayload,
} from './backup';
import { DEFAULT_CATEGORIES, SCHEMA_SQL, type SqlExecutor } from './schema';

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  is_archived: number;
}

interface WeekRow {
  week_id: string;
  initial_budget: number;
  is_closed: number;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AdditionRow {
  id: string;
  week_id: string;
  amount: number;
  note: string | null;
  created_at: string;
}

interface ExpenseRow {
  id: string;
  amount: number;
  category_id: string;
  source: string;
  note: string | null;
  spent_at: string;
  week_id: string;
  month_key: string;
  created_at: string;
}

interface SavingsMovementRow {
  id: string;
  type: string;
  amount: number;
  week_id: string | null;
  note: string | null;
  created_at: string;
}

interface SettingRow {
  key: string;
  value: string;
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    sortOrder: row.sort_order,
    isArchived: row.is_archived === 1,
  };
}

function mapWeek(row: WeekRow): WeekBudget {
  return {
    weekId: row.week_id,
    initialBudget: row.initial_budget,
    isClosed: row.is_closed === 1,
    closedAt: row.closed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAddition(row: AdditionRow): BudgetAddition {
  return {
    id: row.id,
    weekId: row.week_id,
    amount: row.amount,
    note: row.note,
    createdAt: row.created_at,
  };
}

function mapExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    amount: row.amount,
    categoryId: row.category_id,
    source: row.source as ExpenseSource,
    note: row.note,
    spentAt: row.spent_at,
    weekId: row.week_id,
    monthKey: row.month_key,
    createdAt: row.created_at,
  };
}

function mapSavingsMovement(row: SavingsMovementRow): SavingsMovement {
  return {
    id: row.id,
    type: row.type as SavingsMovement['type'],
    amount: row.amount,
    weekId: row.week_id,
    note: row.note,
    createdAt: row.created_at,
  };
}

export class ContaRepository {
  constructor(private readonly db: SqlExecutor) {}

  async initialize(): Promise<void> {
    await this.db.exec(SCHEMA_SQL);

    const countRow = await this.db.getFirst<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM categories'
    );
    if ((countRow?.cnt ?? 0) === 0) {
      await this.db.withTransaction(async () => {
        for (const cat of DEFAULT_CATEGORIES) {
          await this.db.run(
            'INSERT INTO categories (id, name, icon, color, sort_order, is_archived) VALUES (?, ?, ?, ?, ?, 0)',
            [cat.id, cat.name, cat.icon, cat.color, cat.sortOrder]
          );
        }
      });
    }

    await this.db.run(
      'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)',
      ['themeMode', 'system']
    );
    await this.db.run(
      'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)',
      ['accentKey', 'emerald']
    );
  }

  private async syncClosedWeekRollover(
    weekId: string,
    rollover: number,
    timestamp: string
  ): Promise<void> {
    await this.db.run(
      "DELETE FROM savings_movements WHERE type = 'weekly_rollover' AND week_id = ?",
      [weekId]
    );
    if (rollover > 0) {
      await this.db.run(
        "INSERT INTO savings_movements (id, type, amount, week_id, note, created_at) VALUES (?, 'weekly_rollover', ?, ?, ?, ?)",
        [createId('sav'), rollover, weekId, 'Sobrante semanal', timestamp]
      );
    }
  }

  private async computeWeekRolloverFromDb(weekId: string): Promise<number> {
    const weekRow = await this.db.getFirst<WeekRow>(
      'SELECT * FROM weeks WHERE week_id = ?',
      [weekId]
    );
    if (!weekRow) return 0;

    const addRow = await this.db.getFirst<{ total: number | null }>(
      'SELECT SUM(amount) as total FROM budget_additions WHERE week_id = ?',
      [weekId]
    );
    const spentRow = await this.db.getFirst<{ total: number | null }>(
      "SELECT SUM(amount) as total FROM expenses WHERE week_id = ? AND source = 'weekly'",
      [weekId]
    );
    const totalBudget = roundMoney(weekRow.initial_budget + (addRow?.total ?? 0));
    const weeklySpent = roundMoney(spentRow?.total ?? 0);
    return Math.max(0, roundMoney(totalBudget - weeklySpent));
  }

  private async recalculateRolloverIfClosed(weekId: string): Promise<void> {
    const weekRow = await this.db.getFirst<WeekRow>(
      'SELECT * FROM weeks WHERE week_id = ?',
      [weekId]
    );
    if (!weekRow || weekRow.is_closed !== 1) return;

    const rollover = await this.computeWeekRolloverFromDb(weekId);
    const timestamp = weekRow.closed_at ?? formatLocalDateTime(new Date());
    await this.syncClosedWeekRollover(weekId, rollover, timestamp);
  }

  async closeElapsedWeeks(
    today: Date = new Date()
  ): Promise<{ closedCount: number; totalRolledOver: number }> {
    const currentWeekId = getWeekStartSunday(today);
    const pendingRows = await this.db.getAll<WeekRow>(
      'SELECT * FROM weeks WHERE week_id < ? AND is_closed = 0 ORDER BY week_id ASC',
      [currentWeekId]
    );

    if (pendingRows.length === 0) {
      return { closedCount: 0, totalRolledOver: 0 };
    }

    const nowIso = formatLocalDateTime(today);
    let totalRolledOver = 0;

    await this.db.withTransaction(async () => {
      for (const row of pendingRows) {
        const rollover = await this.computeWeekRolloverFromDb(row.week_id);
        await this.db.run(
          'UPDATE weeks SET is_closed = 1, closed_at = ?, updated_at = ? WHERE week_id = ?',
          [nowIso, nowIso, row.week_id]
        );
        await this.syncClosedWeekRollover(row.week_id, rollover, nowIso);
        totalRolledOver = roundMoney(totalRolledOver + rollover);
      }
    });

    return {
      closedCount: pendingRows.length,
      totalRolledOver,
    };
  }

  async listCategories(includeArchived = false): Promise<Category[]> {
    const sql = includeArchived
      ? 'SELECT * FROM categories ORDER BY sort_order ASC, name ASC'
      : 'SELECT * FROM categories WHERE is_archived = 0 ORDER BY sort_order ASC, name ASC';
    const rows = await this.db.getAll<CategoryRow>(sql);
    return rows.map(mapCategory);
  }

  async createCategory(input: {
    name: string;
    icon: string;
    color: string;
  }): Promise<Category> {
    const trimmed = input.name.trim();
    if (!trimmed) {
      throw new Error('El nombre de la categoría es obligatorio.');
    }
    const maxRow = await this.db.getFirst<{ max_order: number | null }>(
      'SELECT MAX(sort_order) as max_order FROM categories'
    );
    const sortOrder = (maxRow?.max_order ?? 0) + 1;
    const id = createId('cat');

    await this.db.run(
      'INSERT INTO categories (id, name, icon, color, sort_order, is_archived) VALUES (?, ?, ?, ?, ?, 0)',
      [id, trimmed, input.icon, input.color, sortOrder]
    );

    return {
      id,
      name: trimmed,
      icon: input.icon,
      color: input.color,
      sortOrder,
      isArchived: false,
    };
  }

  async updateCategory(
    id: string,
    input: { name: string; icon: string; color: string }
  ): Promise<void> {
    const trimmed = input.name.trim();
    if (!trimmed) {
      throw new Error('El nombre de la categoría es obligatorio.');
    }
    await this.db.run(
      'UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?',
      [trimmed, input.icon, input.color, id]
    );
  }

  async deleteOrArchiveCategory(id: string): Promise<'archived' | 'deleted'> {
    const usedRow = await this.db.getFirst<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM expenses WHERE category_id = ?',
      [id]
    );
    if ((usedRow?.cnt ?? 0) > 0) {
      await this.db.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [
        id,
      ]);
      return 'archived';
    }
    await this.db.run('DELETE FROM categories WHERE id = ?', [id]);
    return 'deleted';
  }

  async getWeek(weekId: string): Promise<WeekBudget | null> {
    const row = await this.db.getFirst<WeekRow>(
      'SELECT * FROM weeks WHERE week_id = ?',
      [weekId]
    );
    return row ? mapWeek(row) : null;
  }

  async getLatestWeekBudget(beforeWeekId?: string): Promise<WeekBudget | null> {
    const row = beforeWeekId
      ? await this.db.getFirst<WeekRow>(
          'SELECT * FROM weeks WHERE week_id < ? AND initial_budget > 0 ORDER BY week_id DESC LIMIT 1',
          [beforeWeekId]
        )
      : await this.db.getFirst<WeekRow>(
          'SELECT * FROM weeks WHERE initial_budget > 0 ORDER BY week_id DESC LIMIT 1'
        );
    return row ? mapWeek(row) : null;
  }

  async setInitialBudget(weekId: string, amount: number): Promise<WeekBudget> {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('El presupuesto inicial no puede ser negativo.');
    }
    const cleanAmount = roundMoney(amount);
    const nowIso = formatLocalDateTime(new Date());

    await this.db.withTransaction(async () => {
      await this.db.run(
        `INSERT INTO weeks (week_id, initial_budget, is_closed, closed_at, created_at, updated_at)
         VALUES (?, ?, 0, NULL, ?, ?)
         ON CONFLICT(week_id) DO UPDATE SET initial_budget = excluded.initial_budget, updated_at = excluded.updated_at`,
        [weekId, cleanAmount, nowIso, nowIso]
      );
      await this.recalculateRolloverIfClosed(weekId);
    });

    const updated = await this.getWeek(weekId);
    if (!updated) {
      throw new Error('No se pudo guardar el presupuesto semanal.');
    }
    return updated;
  }

  async listBudgetAdditions(weekId: string): Promise<BudgetAddition[]> {
    const rows = await this.db.getAll<AdditionRow>(
      'SELECT * FROM budget_additions WHERE week_id = ? ORDER BY created_at DESC',
      [weekId]
    );
    return rows.map(mapAddition);
  }

  async addBudgetAddition(
    weekId: string,
    amount: number,
    note: string | null = null,
    createdAt?: string
  ): Promise<BudgetAddition> {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('El monto agregado debe ser mayor a 0.');
    }
    const cleanAmount = roundMoney(amount);
    const timestamp = createdAt ?? formatLocalDateTime(new Date());
    const id = createId('add');
    const cleanNote = note?.trim() ? note.trim() : null;

    await this.db.withTransaction(async () => {
      await this.db.run(
        `INSERT OR IGNORE INTO weeks (week_id, initial_budget, is_closed, closed_at, created_at, updated_at)
         VALUES (?, 0, 0, NULL, ?, ?)`,
        [weekId, timestamp, timestamp]
      );
      await this.db.run(
        'INSERT INTO budget_additions (id, week_id, amount, note, created_at) VALUES (?, ?, ?, ?, ?)',
        [id, weekId, cleanAmount, cleanNote, timestamp]
      );
      await this.recalculateRolloverIfClosed(weekId);
    });

    return {
      id,
      weekId,
      amount: cleanAmount,
      note: cleanNote,
      createdAt: timestamp,
    };
  }

  async deleteBudgetAddition(id: string): Promise<void> {
    const existing = await this.db.getFirst<AdditionRow>(
      'SELECT * FROM budget_additions WHERE id = ?',
      [id]
    );
    if (!existing) return;

    await this.db.withTransaction(async () => {
      await this.db.run('DELETE FROM budget_additions WHERE id = ?', [id]);
      await this.recalculateRolloverIfClosed(existing.week_id);
    });
  }

  async addExpense(input: {
    amount: number;
    categoryId: string;
    source: ExpenseSource;
    note?: string | null;
    spentAt?: string;
  }): Promise<Expense> {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('El monto del gasto debe ser mayor a 0.');
    }
    const cleanAmount = roundMoney(input.amount);
    const spentAt = input.spentAt ?? formatLocalDateTime(new Date());
    const spentDate = parseLocalDateTime(spentAt);
    const weekId = getWeekStartSunday(spentDate);
    const monthKey = getMonthKey(spentDate);
    const createdAt = formatLocalDateTime(new Date());
    const id = createId('exp');
    const cleanNote = input.note?.trim() ? input.note.trim() : null;

    await this.db.withTransaction(async () => {
      await this.db.run(
        `INSERT INTO expenses (id, amount, category_id, source, note, spent_at, week_id, month_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          cleanAmount,
          input.categoryId,
          input.source,
          cleanNote,
          spentAt,
          weekId,
          monthKey,
          createdAt,
        ]
      );
      await this.recalculateRolloverIfClosed(weekId);
    });

    return {
      id,
      amount: cleanAmount,
      categoryId: input.categoryId,
      source: input.source,
      note: cleanNote,
      spentAt,
      weekId,
      monthKey,
      createdAt,
    };
  }

  async updateExpense(
    id: string,
    input: {
      amount: number;
      categoryId: string;
      source: ExpenseSource;
      note?: string | null;
      spentAt: string;
    }
  ): Promise<void> {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('El monto del gasto debe ser mayor a 0.');
    }
    const existing = await this.db.getFirst<ExpenseRow>(
      'SELECT * FROM expenses WHERE id = ?',
      [id]
    );
    if (!existing) {
      throw new Error('No se encontró el gasto a editar.');
    }

    const cleanAmount = roundMoney(input.amount);
    const spentDate = parseLocalDateTime(input.spentAt);
    const newWeekId = getWeekStartSunday(spentDate);
    const newMonthKey = getMonthKey(spentDate);
    const cleanNote = input.note?.trim() ? input.note.trim() : null;

    await this.db.withTransaction(async () => {
      await this.db.run(
        `UPDATE expenses
         SET amount = ?, category_id = ?, source = ?, note = ?, spent_at = ?, week_id = ?, month_key = ?
         WHERE id = ?`,
        [
          cleanAmount,
          input.categoryId,
          input.source,
          cleanNote,
          input.spentAt,
          newWeekId,
          newMonthKey,
          id,
        ]
      );
      await this.recalculateRolloverIfClosed(existing.week_id);
      if (newWeekId !== existing.week_id) {
        await this.recalculateRolloverIfClosed(newWeekId);
      }
    });
  }

  async deleteExpense(id: string): Promise<void> {
    const existing = await this.db.getFirst<ExpenseRow>(
      'SELECT * FROM expenses WHERE id = ?',
      [id]
    );
    if (!existing) return;

    await this.db.withTransaction(async () => {
      await this.db.run('DELETE FROM expenses WHERE id = ?', [id]);
      await this.recalculateRolloverIfClosed(existing.week_id);
    });
  }

  async listExpensesByWeek(weekId: string): Promise<Expense[]> {
    const rows = await this.db.getAll<ExpenseRow>(
      'SELECT * FROM expenses WHERE week_id = ? ORDER BY spent_at DESC, created_at DESC',
      [weekId]
    );
    return rows.map(mapExpense);
  }

  async listExpensesByMonth(monthKey: string): Promise<Expense[]> {
    const rows = await this.db.getAll<ExpenseRow>(
      'SELECT * FROM expenses WHERE month_key = ? ORDER BY spent_at DESC, created_at DESC',
      [monthKey]
    );
    return rows.map(mapExpense);
  }

  async getSavingsBalance(): Promise<number> {
    const movementRows = await this.db.getAll<SavingsMovementRow>(
      'SELECT * FROM savings_movements'
    );
    const savingsExpenseRows = await this.db.getAll<ExpenseRow>(
      "SELECT * FROM expenses WHERE source = 'savings'"
    );
    return computeSavingsBalance(
      movementRows.map(mapSavingsMovement),
      savingsExpenseRows.map(mapExpense)
    );
  }

  async listSavingsLedger(): Promise<SavingsLedgerEntry[]> {
    const movements = (
      await this.db.getAll<SavingsMovementRow>('SELECT * FROM savings_movements')
    ).map(mapSavingsMovement);

    const categories = await this.listCategories(true);
    const catMap = new Map(categories.map((c) => [c.id, c.name]));

    const savingsExpenses = (
      await this.db.getAll<ExpenseRow>(
        "SELECT * FROM expenses WHERE source = 'savings'"
      )
    ).map(mapExpense);

    const entries: SavingsLedgerEntry[] = [];

    for (const m of movements) {
      if (m.type === 'weekly_rollover') {
        entries.push({
          id: `led_${m.id}`,
          kind: 'weekly_rollover',
          amount: m.amount,
          title: 'Sobrante semanal',
          subtitle: m.weekId ? formatWeekRangeLabel(m.weekId) : null,
          occurredAt: m.createdAt,
          weekId: m.weekId,
          sourceId: m.id,
        });
      } else {
        entries.push({
          id: `led_${m.id}`,
          kind: 'manual_deposit',
          amount: m.amount,
          title: m.note?.trim() || 'Aporte a ahorro',
          subtitle: 'Aporte manual',
          occurredAt: m.createdAt,
          weekId: null,
          sourceId: m.id,
        });
      }
    }

    for (const e of savingsExpenses) {
      const catName = catMap.get(e.categoryId) ?? 'Gasto';
      entries.push({
        id: `led_${e.id}`,
        kind: 'savings_expense',
        amount: -e.amount,
        title: e.note?.trim() || catName,
        subtitle: catName,
        occurredAt: e.spentAt,
        weekId: e.weekId,
        sourceId: e.id,
      });
    }

    entries.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    return entries;
  }

  async addManualSavingsDeposit(
    amount: number,
    note: string | null = null,
    createdAt?: string
  ): Promise<SavingsMovement> {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('El monto del aporte debe ser mayor a 0.');
    }
    const cleanAmount = roundMoney(amount);
    const timestamp = createdAt ?? formatLocalDateTime(new Date());
    const id = createId('sav');
    const cleanNote = note?.trim() ? note.trim() : null;

    await this.db.run(
      "INSERT INTO savings_movements (id, type, amount, week_id, note, created_at) VALUES (?, 'manual_deposit', ?, NULL, ?, ?)",
      [id, cleanAmount, cleanNote, timestamp]
    );

    return {
      id,
      type: 'manual_deposit',
      amount: cleanAmount,
      weekId: null,
      note: cleanNote,
      createdAt: timestamp,
    };
  }

  async deleteManualSavingsDeposit(id: string): Promise<void> {
    await this.db.run(
      "DELETE FROM savings_movements WHERE id = ? AND type = 'manual_deposit'",
      [id]
    );
  }

  async getWeekSummary(weekId: string): Promise<WeekSummary> {
    const [week, additions, expenses, categories] = await Promise.all([
      this.getWeek(weekId),
      this.listBudgetAdditions(weekId),
      this.listExpensesByWeek(weekId),
      this.listCategories(true),
    ]);

    return computeWeekSummary(weekId, week, additions, expenses, categories);
  }

  async getMonthSummary(monthKey: string): Promise<MonthSummary> {
    const likePattern = `${monthKey}-%`;
    const [weekRows, additionRows, expenses, rolloverRows, depositRows, categories] =
      await Promise.all([
        this.db.getAll<WeekRow>(
          'SELECT * FROM weeks WHERE week_id LIKE ?',
          [likePattern]
        ),
        this.db.getAll<AdditionRow>(
          'SELECT * FROM budget_additions WHERE week_id LIKE ?',
          [likePattern]
        ),
        this.listExpensesByMonth(monthKey),
        this.db.getAll<SavingsMovementRow>(
          "SELECT * FROM savings_movements WHERE type = 'weekly_rollover' AND week_id LIKE ?",
          [likePattern]
        ),
        this.db.getAll<SavingsMovementRow>(
          "SELECT * FROM savings_movements WHERE type = 'manual_deposit' AND created_at LIKE ?",
          [likePattern]
        ),
        this.listCategories(true),
      ]);

    return computeMonthSummary(
      monthKey,
      weekRows.map(mapWeek),
      additionRows.map(mapAddition),
      expenses,
      rolloverRows.map(mapSavingsMovement),
      depositRows.map(mapSavingsMovement),
      categories
    );
  }

  async getSettings(): Promise<AppSettings> {
    const rows = await this.db.getAll<SettingRow>(
      'SELECT key, value FROM app_settings'
    );
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const rawTheme = map.get('themeMode');
    const rawAccent = map.get('accentKey');

    const themeMode: ThemeMode =
      rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system'
        ? rawTheme
        : 'system';

    const accentKey: AccentKey =
      rawAccent === 'emerald' ||
      rawAccent === 'slateBlue' ||
      rawAccent === 'terracotta' ||
      rawAccent === 'lavender' ||
      rawAccent === 'monochrome'
        ? rawAccent
        : 'emerald';

    return { themeMode, accentKey };
  }

  async updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    if (partial.themeMode) {
      await this.db.run(
        'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        ['themeMode', partial.themeMode]
      );
    }
    if (partial.accentKey) {
      await this.db.run(
        'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        ['accentKey', partial.accentKey]
      );
    }
    return this.getSettings();
  }

  async exportBackup(): Promise<BackupPayload> {
    return exportBackupData(this.db);
  }

  async importBackup(rawPayload: unknown): Promise<void> {
    const validated = validateBackupPayload(rawPayload);
    await importBackupData(this.db, validated);
  }
}
