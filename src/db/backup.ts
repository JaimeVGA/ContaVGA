import { formatLocalDateTime } from '../domain/dates';
import type {
  AccentKey,
  AppSettings,
  BackupPayload,
  BudgetAddition,
  Category,
  Expense,
  SavingsMovement,
  ThemeMode,
  WeekBudget,
} from '../types/models';
import type { SqlExecutor } from './schema';

export const BACKUP_SCHEMA_VERSION = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Campo inválido en respaldo: ${field}`);
  }
  return value;
}

function asOptionalString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new Error('Campo de texto inválido en respaldo.');
  }
  return value;
}

function asNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Número inválido en respaldo: ${field}`);
  }
  return value;
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!isRecord(raw)) {
    throw new Error('El archivo de respaldo no tiene un formato JSON válido.');
  }
  if (raw.app !== 'ContaVGA') {
    throw new Error('Este archivo no pertenece a ContaVGA.');
  }
  if (raw.version !== BACKUP_SCHEMA_VERSION) {
    throw new Error(
      `Versión de respaldo no soportada (${String(raw.version)}).`
    );
  }
  if (!isRecord(raw.data)) {
    throw new Error('El respaldo no contiene la sección de datos.');
  }

  const data = raw.data;
  if (
    !Array.isArray(data.categories) ||
    !Array.isArray(data.weeks) ||
    !Array.isArray(data.budgetAdditions) ||
    !Array.isArray(data.expenses) ||
    !Array.isArray(data.savingsMovements)
  ) {
    throw new Error('Faltan tablas requeridas en el respaldo.');
  }

  const categories: Category[] = data.categories.map((item, idx) => {
    if (!isRecord(item)) throw new Error(`Categoría inválida #${idx}`);
    return {
      id: asNonEmptyString(item.id, 'categories.id'),
      name: asNonEmptyString(item.name, 'categories.name'),
      icon: asNonEmptyString(item.icon, 'categories.icon'),
      color: asNonEmptyString(item.color, 'categories.color'),
      sortOrder: asNumber(item.sortOrder, 'categories.sortOrder'),
      isArchived: Boolean(item.isArchived),
    };
  });

  const weeks: WeekBudget[] = data.weeks.map((item, idx) => {
    if (!isRecord(item)) throw new Error(`Semana inválida #${idx}`);
    const initialBudget = asNumber(item.initialBudget, 'weeks.initialBudget');
    if (initialBudget < 0) {
      throw new Error('Presupuesto inicial negativo en respaldo.');
    }
    return {
      weekId: asNonEmptyString(item.weekId, 'weeks.weekId'),
      initialBudget,
      isClosed: Boolean(item.isClosed),
      closedAt: asOptionalString(item.closedAt),
      createdAt: asNonEmptyString(item.createdAt, 'weeks.createdAt'),
      updatedAt: asNonEmptyString(item.updatedAt, 'weeks.updatedAt'),
    };
  });

  const budgetAdditions: BudgetAddition[] = data.budgetAdditions.map(
    (item, idx) => {
      if (!isRecord(item)) throw new Error(`Adición inválida #${idx}`);
      const amount = asNumber(item.amount, 'budgetAdditions.amount');
      if (amount <= 0) {
        throw new Error('Monto de adición inválido en respaldo.');
      }
      return {
        id: asNonEmptyString(item.id, 'budgetAdditions.id'),
        weekId: asNonEmptyString(item.weekId, 'budgetAdditions.weekId'),
        amount,
        note: asOptionalString(item.note),
        createdAt: asNonEmptyString(item.createdAt, 'budgetAdditions.createdAt'),
      };
    }
  );

  const expenses: Expense[] = data.expenses.map((item, idx) => {
    if (!isRecord(item)) throw new Error(`Gasto inválido #${idx}`);
    const amount = asNumber(item.amount, 'expenses.amount');
    if (amount <= 0) {
      throw new Error('Monto de gasto inválido en respaldo.');
    }
    if (item.source !== 'weekly' && item.source !== 'savings') {
      throw new Error(`Origen de gasto inválido: ${String(item.source)}`);
    }
    return {
      id: asNonEmptyString(item.id, 'expenses.id'),
      amount,
      categoryId: asNonEmptyString(item.categoryId, 'expenses.categoryId'),
      source: item.source,
      note: asOptionalString(item.note),
      spentAt: asNonEmptyString(item.spentAt, 'expenses.spentAt'),
      weekId: asNonEmptyString(item.weekId, 'expenses.weekId'),
      monthKey: asNonEmptyString(item.monthKey, 'expenses.monthKey'),
      createdAt: asNonEmptyString(item.createdAt, 'expenses.createdAt'),
    };
  });

  const savingsMovements: SavingsMovement[] = data.savingsMovements.map(
    (item, idx) => {
      if (!isRecord(item)) throw new Error(`Movimiento de ahorro inválido #${idx}`);
      if (item.type !== 'weekly_rollover' && item.type !== 'manual_deposit') {
        throw new Error(`Tipo de ahorro inválido: ${String(item.type)}`);
      }
      return {
        id: asNonEmptyString(item.id, 'savingsMovements.id'),
        type: item.type,
        amount: asNumber(item.amount, 'savingsMovements.amount'),
        weekId: asOptionalString(item.weekId),
        note: asOptionalString(item.note),
        createdAt: asNonEmptyString(item.createdAt, 'savingsMovements.createdAt'),
      };
    }
  );

  const rawSettings = isRecord(data.settings) ? data.settings : {};
  const themeMode: ThemeMode =
    rawSettings.themeMode === 'light' ||
    rawSettings.themeMode === 'dark' ||
    rawSettings.themeMode === 'system'
      ? rawSettings.themeMode
      : 'system';
  const accentKey: AccentKey =
    rawSettings.accentKey === 'emerald' ||
    rawSettings.accentKey === 'slateBlue' ||
    rawSettings.accentKey === 'terracotta' ||
    rawSettings.accentKey === 'lavender' ||
    rawSettings.accentKey === 'monochrome'
      ? rawSettings.accentKey
      : 'emerald';

  const settings: AppSettings = { themeMode, accentKey };

  return {
    version: 1,
    exportedAt:
      typeof raw.exportedAt === 'string'
        ? raw.exportedAt
        : formatLocalDateTime(new Date()),
    app: 'ContaVGA',
    data: {
      categories,
      weeks,
      budgetAdditions,
      expenses,
      savingsMovements,
      settings,
    },
  };
}

export async function exportBackupData(db: SqlExecutor): Promise<BackupPayload> {
  const [catRows, weekRows, addRows, expRows, savRows, settingRows] =
    await Promise.all([
      db.getAll<{
        id: string;
        name: string;
        icon: string;
        color: string;
        sort_order: number;
        is_archived: number;
      }>('SELECT * FROM categories ORDER BY sort_order ASC'),
      db.getAll<{
        week_id: string;
        initial_budget: number;
        is_closed: number;
        closed_at: string | null;
        created_at: string;
        updated_at: string;
      }>('SELECT * FROM weeks ORDER BY week_id ASC'),
      db.getAll<{
        id: string;
        week_id: string;
        amount: number;
        note: string | null;
        created_at: string;
      }>('SELECT * FROM budget_additions ORDER BY created_at ASC'),
      db.getAll<{
        id: string;
        amount: number;
        category_id: string;
        source: 'weekly' | 'savings';
        note: string | null;
        spent_at: string;
        week_id: string;
        month_key: string;
        created_at: string;
      }>('SELECT * FROM expenses ORDER BY spent_at ASC'),
      db.getAll<{
        id: string;
        type: 'weekly_rollover' | 'manual_deposit';
        amount: number;
        week_id: string | null;
        note: string | null;
        created_at: string;
      }>('SELECT * FROM savings_movements ORDER BY created_at ASC'),
      db.getAll<{ key: string; value: string }>(
        'SELECT key, value FROM app_settings'
      ),
    ]);

  const settingMap = new Map(settingRows.map((s) => [s.key, s.value]));
  const rawTheme = settingMap.get('themeMode');
  const rawAccent = settingMap.get('accentKey');

  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: formatLocalDateTime(new Date()),
    app: 'ContaVGA',
    data: {
      categories: catRows.map((r) => ({
        id: r.id,
        name: r.name,
        icon: r.icon,
        color: r.color,
        sortOrder: r.sort_order,
        isArchived: r.is_archived === 1,
      })),
      weeks: weekRows.map((r) => ({
        weekId: r.week_id,
        initialBudget: r.initial_budget,
        isClosed: r.is_closed === 1,
        closedAt: r.closed_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
      budgetAdditions: addRows.map((r) => ({
        id: r.id,
        weekId: r.week_id,
        amount: r.amount,
        note: r.note,
        createdAt: r.created_at,
      })),
      expenses: expRows.map((r) => ({
        id: r.id,
        amount: r.amount,
        categoryId: r.category_id,
        source: r.source,
        note: r.note,
        spentAt: r.spent_at,
        weekId: r.week_id,
        monthKey: r.month_key,
        createdAt: r.created_at,
      })),
      savingsMovements: savRows.map((r) => ({
        id: r.id,
        type: r.type,
        amount: r.amount,
        weekId: r.week_id,
        note: r.note,
        createdAt: r.created_at,
      })),
      settings: {
        themeMode:
          rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system'
            ? rawTheme
            : 'system',
        accentKey:
          rawAccent === 'emerald' ||
          rawAccent === 'slateBlue' ||
          rawAccent === 'terracotta' ||
          rawAccent === 'lavender' ||
          rawAccent === 'monochrome'
            ? rawAccent
            : 'emerald',
      },
    },
  };
}

export async function importBackupData(
  db: SqlExecutor,
  rawPayload: BackupPayload
): Promise<void> {
  const payload = validateBackupPayload(rawPayload);

  await db.withTransaction(async () => {
    await db.run('DELETE FROM savings_movements');
    await db.run('DELETE FROM expenses');
    await db.run('DELETE FROM budget_additions');
    await db.run('DELETE FROM weeks');
    await db.run('DELETE FROM categories');
    await db.run('DELETE FROM app_settings');

    for (const c of payload.data.categories) {
      await db.run(
        'INSERT INTO categories (id, name, icon, color, sort_order, is_archived) VALUES (?, ?, ?, ?, ?, ?)',
        [c.id, c.name, c.icon, c.color, c.sortOrder, c.isArchived ? 1 : 0]
      );
    }

    for (const w of payload.data.weeks) {
      await db.run(
        'INSERT INTO weeks (week_id, initial_budget, is_closed, closed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [
          w.weekId,
          w.initialBudget,
          w.isClosed ? 1 : 0,
          w.closedAt,
          w.createdAt,
          w.updatedAt,
        ]
      );
    }

    for (const a of payload.data.budgetAdditions) {
      await db.run(
        'INSERT INTO budget_additions (id, week_id, amount, note, created_at) VALUES (?, ?, ?, ?, ?)',
        [a.id, a.weekId, a.amount, a.note, a.createdAt]
      );
    }

    for (const e of payload.data.expenses) {
      await db.run(
        'INSERT INTO expenses (id, amount, category_id, source, note, spent_at, week_id, month_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          e.id,
          e.amount,
          e.categoryId,
          e.source,
          e.note,
          e.spentAt,
          e.weekId,
          e.monthKey,
          e.createdAt,
        ]
      );
    }

    for (const m of payload.data.savingsMovements) {
      await db.run(
        'INSERT INTO savings_movements (id, type, amount, week_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [m.id, m.type, m.amount, m.weekId, m.note, m.createdAt]
      );
    }

    await db.run('INSERT INTO app_settings (key, value) VALUES (?, ?)', [
      'themeMode',
      payload.data.settings.themeMode,
    ]);
    await db.run('INSERT INTO app_settings (key, value) VALUES (?, ?)', [
      'accentKey',
      payload.data.settings.accentKey,
    ]);
  });
}
