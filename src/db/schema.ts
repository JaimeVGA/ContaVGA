export type SqlParam = string | number | null;

export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(
    sql: string,
    params?: SqlParam[]
  ): Promise<{ lastInsertRowId?: number; changes: number }>;
  getFirst<T>(sql: string, params?: SqlParam[]): Promise<T | null>;
  getAll<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  withTransaction(task: () => Promise<void>): Promise<void>;
}

export interface DefaultCategorySeed {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  {
    id: 'cat-transporte',
    name: 'Transporte',
    icon: 'bus-outline',
    color: '#4F8EF7',
    sortOrder: 1,
  },
  {
    id: 'cat-desayuno',
    name: 'Desayuno',
    icon: 'cafe-outline',
    color: '#F59E0B',
    sortOrder: 2,
  },
  {
    id: 'cat-despensa',
    name: 'Despensa',
    icon: 'cart-outline',
    color: '#10B981',
    sortOrder: 3,
  },
  {
    id: 'cat-comida',
    name: 'Comida',
    icon: 'restaurant-outline',
    color: '#EF6C4D',
    sortOrder: 4,
  },
  {
    id: 'cat-cenas',
    name: 'Cenas',
    icon: 'moon-outline',
    color: '#8B5CF6',
    sortOrder: 5,
  },
  {
    id: 'cat-golosinas',
    name: 'Golosinas',
    icon: 'ice-cream-outline',
    color: '#EC4899',
    sortOrder: 6,
  },
  {
    id: 'cat-salud',
    name: 'Salud',
    icon: 'medkit-outline',
    color: '#06B6D4',
    sortOrder: 7,
  },
];

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  is_archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS weeks (
  week_id TEXT PRIMARY KEY,
  initial_budget REAL NOT NULL DEFAULT 0,
  is_closed INTEGER NOT NULL DEFAULT 0,
  closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS budget_additions (
  id TEXT PRIMARY KEY,
  week_id TEXT NOT NULL,
  amount REAL NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (week_id) REFERENCES weeks(week_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  amount REAL NOT NULL,
  category_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('weekly', 'savings')),
  note TEXT,
  spent_at TEXT NOT NULL,
  week_id TEXT NOT NULL,
  month_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS savings_movements (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('weekly_rollover', 'manual_deposit')),
  amount REAL NOT NULL,
  week_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_expenses_week ON expenses(week_id);
CREATE INDEX IF NOT EXISTS idx_expenses_month ON expenses(month_key);
CREATE INDEX IF NOT EXISTS idx_additions_week ON budget_additions(week_id);
CREATE INDEX IF NOT EXISTS idx_savings_week ON savings_movements(week_id);
`;
