# ContaVGA Implementation Plan (Expo SDK 58 + Expo Router)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **ContaVGA**, a 100% local, offline-first minimalist Android weekly expense & savings tracker using React Native + Expo SDK 58 (TypeScript, Expo Router) and `expo-sqlite`, with Sunday–Saturday weekly budgets, mid-week budget additions, automatic leftover rollover to Ahorro, selectable expense funding source (`Semanal` vs `Ahorro`), monthly combined summary, top navbar (`Gráfica`/`Gastos` + `Semana`/`Mes`), configurable themes, and JSON backup export/import.

**Architecture:** Clean separation between pure domain logic (`src/domain/`), SQLite persistence behind a thin `SqlExecutor` interface (`src/db/`), React contexts for theme and reactive data (`src/theme/`, `src/context/`), minimalist UI components (`src/components/`), and Expo Router file-based screens (`src/app/`). Using `SqlExecutor` allows production to use `expo-sqlite` while Vitest runs real SQLite integration tests via Node 24's built-in `node:sqlite` (`DatabaseSync(':memory:')`).

**Tech Stack:** Expo SDK 58 (`blank-typescript` + `expo-router`), TypeScript, `expo-sqlite`, `react-native-svg`, `@expo/vector-icons`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `react-native-safe-area-context`, `react-native-screens`, `vitest`.

**Spec:** `docs/superpowers/specs/2026-12-07-contavga-design.md`

## Global Constraints
- Follow `AGENTS.md`: use `expo-router` (`src/app/` routes, `_layout.tsx` navigators), keep non-route code outside `src/app/`, use `npx expo install`, verify SDK 58 APIs against installed `.d.ts`/docs, and pass `npx expo lint` and `npx tsc --noEmit`.
- 100% local offline-first Android app; no accounts, no cloud sync, no bank integrations.
- Spanish UI copy throughout (`ContaVGA`, `Semana`, `Mes`, `Gráfica`, `Gastos`, `Disponible`, `Ahorro`, `Semanal`).
- Weeks run Sunday 00:00 to Saturday 23:59 local time (`week_id = YYYY-MM-DD` of Sunday).
- Single general weekly budget (no per-category caps); users can add extra money to a week's budget and directly to Ahorro.
- Leftover weekly budget (`max(0, totalBudget - weeklySpent)`) automatically transfers to Ahorro when the week closes; overspending transfers `$0` and never auto-deducts from Ahorro.
- Expenses paid from `Ahorro` count in category and monthly totals, do not reduce `disponible_semana`, and show a subtle `Ahorro` badge.
- Ahorro balance is allowed to go negative with a soft visual warning (never hard-blocks logging or retroactive edits).
- Monthly summary aggregates expenses by exact calendar month (`YYYY-MM`); boundary weeks attribute their `totalBudget` and `weekly_rollover` to the month of their start Sunday (`week_id`).
- Preloaded categories: `Transporte`, `Desayuno`, `Despensa`, `Comida`, `Cenas`, `Golosinas`, `Salud`. Deleting a category with expenses archives it (`is_archived = 1`) instead of losing history.

## Review Focus (pinned by tests)
1. **Local-time Sunday boundary:** Sunday 00:05 and Saturday 23:55 map to the same local `week_id` without UTC off-by-one drift.
2. **Overspent week rollover:** `weeklySpent > totalBudget` produces `0` rollover and never reduces Ahorro.
3. **Retroactive edit on closed week:** Adding/editing/deleting an expense or budget addition in a closed week recalculates that week's `weekly_rollover` accurately.
4. **Savings-funded expense isolation:** An expense with `source = 'savings'` reduces Ahorro and appears in category/monthly totals without affecting `disponible_semana`.
5. **Backup validation & atomic restore:** Malformed JSON or unsupported schema version returns a clear error without mutating existing DB rows; valid backup restores all tables identically.

---

## Ordered Tasks

- [ ] **Task 1: Dependencies, Expo Router Config, Docs & Test Setup**
  - Install Expo SDK 58 packages (`expo-router`, `expo-linking`, `expo-constants`, `expo-sqlite`, `react-native-svg`, `@expo/vector-icons`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `react-native-safe-area-context`, `react-native-screens`) + `vitest` + ESLint config for `expo lint`.
  - Inspect installed `.d.ts` definitions for `expo-sqlite` and `expo-file-system`.
  - Update `package.json` (`main: "expo-router/entry"`, `test`, `typecheck`, `lint`), `app.json` (`plugins`, `scheme`, `android.package`, `userInterfaceStyle: "automatic"`), remove `App.tsx`/`index.ts`, create `eas.json` and `vitest.config.ts`.
- [ ] **Task 2: Domain Types, Local Date Utilities & Financial Calculations (TDD)**
  - `src/types/models.ts`, `src/domain/dates.ts`, `src/domain/calculations.ts`, `tests/domain.test.ts`.
- [ ] **Task 3: SQLite Schema, Repository & Backup/Restore (TDD)**
  - `src/db/schema.ts`, `src/db/sqliteAdapter.ts`, `src/db/repository.ts`, `src/db/backup.ts`, `tests/sqliteHelper.ts`, `tests/repository.test.ts`, `tests/backup.test.ts`.
- [ ] **Task 4: Minimalist Theme System & App Data Context**
  - `src/theme/themes.ts`, `src/context/AppDataContext.tsx`.
- [ ] **Task 5: Core Visual Components**
  - `src/components/DonutChart.tsx`, `src/components/ProgressRing.tsx`, `src/components/TopNavbar.tsx`, `src/components/CategoryBreakdownList.tsx`, `src/components/GroupedExpensesList.tsx`, `src/components/ExpenseModal.tsx`, `src/components/BudgetModal.tsx`.
- [ ] **Task 6: Expo Router Screens (`src/app/`)**
  - `src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/savings.tsx`, `src/app/settings.tsx`, `src/app/categories.tsx`.
- [ ] **Task 7: Final Verification & Commit**
  - `npm run typecheck`, `npm test`, `npx expo lint`, `npx expo export --platform android --output-dir .expo-verify`, cleanup, git commit.
