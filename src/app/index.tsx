import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BudgetModal } from '../components/BudgetModal';
import { CategoryBreakdownList } from '../components/CategoryBreakdownList';
import { DonutChart } from '../components/DonutChart';
import { ExpenseModal } from '../components/ExpenseModal';
import { GroupedExpensesList } from '../components/GroupedExpensesList';
import { ProgressRing } from '../components/ProgressRing';
import {
  type PeriodMode,
  TopNavbar,
  type ViewMode,
} from '../components/TopNavbar';
import { useAppData } from '../context/AppDataContext';
import {
  addMonths,
  addWeeks,
  formatCurrency,
  formatLocalDateTime,
  formatMonthLabel,
  formatWeekRangeLabel,
  getMonthKey,
  getWeekStartSunday,
} from '../domain/dates';
import { useTheme } from '../theme/themes';
import type {
  BudgetAddition,
  Category,
  Expense,
  ExpenseSource,
  MonthSummary,
  WeekSummary,
} from '../types/models';

export default function HomeScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    ready,
    error,
    repo,
    refreshKey,
    refresh,
    rolloverNotice,
    dismissRolloverNotice,
  } = useAppData();

  const currentWeekId = getWeekStartSunday(new Date());
  const currentMonthKey = getMonthKey(new Date());

  const [viewMode, setViewMode] = useState<ViewMode>('chart');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('week');
  const [selectedWeekId, setSelectedWeekId] = useState<string>(currentWeekId);
  const [selectedMonthKey, setSelectedMonthKey] =
    useState<string>(currentMonthKey);
  const [filterCategoryId, setFilterCategoryId] = useState<string | null>(null);

  const [activeCategories, setActiveCategories] = useState<Category[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [weekSummary, setWeekSummary] = useState<WeekSummary | null>(null);
  const [monthSummary, setMonthSummary] = useState<MonthSummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [additions, setAdditions] = useState<BudgetAddition[]>([]);
  const [savingsBalance, setSavingsBalance] = useState<number>(0);
  const [lastWeekBudget, setLastWeekBudget] = useState<number | null>(null);

  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);

  useEffect(() => {
    if (!ready || !repo) return;
    let active = true;
    const currentRepo = repo;

    async function run() {
      const [activeCats, allCats, savings, prevWeek] = await Promise.all([
        currentRepo.listCategories(false),
        currentRepo.listCategories(true),
        currentRepo.getSavingsBalance(),
        currentRepo.getLatestWeekBudget(selectedWeekId),
      ]);

      if (!active) return;
      setActiveCategories(activeCats);
      setAllCategories(allCats);
      setSavingsBalance(savings);
      setLastWeekBudget(prevWeek?.initialBudget ?? null);

      if (periodMode === 'week') {
        const [summary, weekExpenses, weekAdditions] = await Promise.all([
          currentRepo.getWeekSummary(selectedWeekId),
          currentRepo.listExpensesByWeek(selectedWeekId),
          currentRepo.listBudgetAdditions(selectedWeekId),
        ]);
        if (!active) return;
        setWeekSummary(summary);
        setExpenses(weekExpenses);
        setAdditions(weekAdditions);
      } else {
        const [summary, monthExpenses] = await Promise.all([
          currentRepo.getMonthSummary(selectedMonthKey),
          currentRepo.listExpensesByMonth(selectedMonthKey),
        ]);
        if (!active) return;
        setMonthSummary(summary);
        setExpenses(monthExpenses);
        setAdditions([]);
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, [ready, repo, refreshKey, periodMode, selectedWeekId, selectedMonthKey]);

  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Ionicons name="alert-circle-outline" size={36} color={theme.danger} />
        <Text style={[styles.errorText, { color: theme.text }]}>{error}</Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  const rangeLabel =
    periodMode === 'week'
      ? formatWeekRangeLabel(selectedWeekId)
      : formatMonthLabel(selectedMonthKey);

  const isCurrentPeriod =
    periodMode === 'week'
      ? selectedWeekId === currentWeekId
      : selectedMonthKey === currentMonthKey;

  function handlePrevRange() {
    setFilterCategoryId(null);
    if (periodMode === 'week') {
      setSelectedWeekId((w) => addWeeks(w, -1));
    } else {
      setSelectedMonthKey((m) => addMonths(m, -1));
    }
  }

  function handleNextRange() {
    setFilterCategoryId(null);
    if (periodMode === 'week') {
      setSelectedWeekId((w) => addWeeks(w, 1));
    } else {
      setSelectedMonthKey((m) => addMonths(m, 1));
    }
  }

  function handleJumpToday() {
    setFilterCategoryId(null);
    setSelectedWeekId(currentWeekId);
    setSelectedMonthKey(currentMonthKey);
  }

  function handlePeriodChange(nextPeriod: PeriodMode) {
    setFilterCategoryId(null);
    setPeriodMode(nextPeriod);
  }

  async function handleSaveExpense(input: {
    id?: string;
    amount: number;
    categoryId: string;
    source: ExpenseSource;
    note: string | null;
    spentAt: string;
  }) {
    if (!repo) return;
    if (input.id) {
      await repo.updateExpense(input.id, {
        amount: input.amount,
        categoryId: input.categoryId,
        source: input.source,
        note: input.note,
        spentAt: input.spentAt,
      });
    } else {
      await repo.addExpense({
        amount: input.amount,
        categoryId: input.categoryId,
        source: input.source,
        note: input.note,
        spentAt: input.spentAt,
      });
    }
    refresh();
  }

  async function handleDeleteExpense(id: string) {
    if (!repo) return;
    await repo.deleteExpense(id);
    refresh();
  }

  async function handleSaveInitialBudget(amount: number) {
    if (!repo) return;
    await repo.setInitialBudget(selectedWeekId, amount);
    refresh();
  }

  async function handleAddBudgetMoney(amount: number, note: string | null) {
    if (!repo) return;
    await repo.addBudgetAddition(selectedWeekId, amount, note);
    refresh();
  }

  async function handleDeleteAddition(id: string) {
    if (!repo) return;
    await repo.deleteBudgetAddition(id);
    refresh();
  }

  async function handleQuickRepeatBudget() {
    if (!repo || !lastWeekBudget || lastWeekBudget <= 0) return;
    await repo.setInitialBudget(selectedWeekId, lastWeekBudget);
    refresh();
  }

  const breakdown =
    periodMode === 'week'
      ? (weekSummary?.byCategory ?? [])
      : (monthSummary?.byCategory ?? []);
  const totalSpent =
    periodMode === 'week'
      ? (weekSummary?.totalSpent ?? 0)
      : (monthSummary?.totalSpent ?? 0);

  const defaultSpentAt =
    periodMode === 'week' && selectedWeekId !== currentWeekId
      ? `${selectedWeekId}T12:00:00`
      : formatLocalDateTime(new Date());

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <View style={{ backgroundColor: theme.surface, paddingTop: insets.top }}>
        <TopNavbar
          viewMode={viewMode}
          periodMode={periodMode}
          rangeLabel={rangeLabel}
          isCurrentPeriod={isCurrentPeriod}
          onChangeViewMode={(next) => {
            if (next === 'chart') setFilterCategoryId(null);
            setViewMode(next);
          }}
          onChangePeriodMode={handlePeriodChange}
          onPrevRange={handlePrevRange}
          onNextRange={handleNextRange}
          onJumpToday={handleJumpToday}
          onOpenSettings={() => router.push('/settings')}
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(96, insets.bottom + 84) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {rolloverNotice ? (
          <View
            style={[
              styles.noticeCard,
              {
                backgroundColor: theme.accentSoft,
                borderColor: theme.accent,
              },
            ]}
          >
            <View style={styles.noticeLeft}>
              <Ionicons
                name="sparkles-outline"
                size={18}
                color={theme.accent}
              />
              <Text style={[styles.noticeText, { color: theme.text }]}>
                Semana cerrada: pasaron{' '}
                <Text style={{ fontWeight: '800', color: theme.accent }}>
                  {formatCurrency(rolloverNotice.totalRolledOver)}
                </Text>{' '}
                a tu Ahorro.
              </Text>
            </View>
            <Pressable onPress={dismissRolloverNotice} hitSlop={8}>
              <Ionicons name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        {periodMode === 'week' &&
        weekSummary &&
        !weekSummary.hasBudget &&
        selectedWeekId === currentWeekId ? (
          <View
            style={[
              styles.sundayBanner,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.sundayTextCol}>
              <Text style={[styles.sundayTitle, { color: theme.text }]}>
                Presupuesto de esta semana
              </Text>
              <Text style={[styles.sundaySub, { color: theme.textSecondary }]}>
                Asigna cuánto vas a gastar de domingo a sábado.
              </Text>
            </View>
            <View style={styles.sundayActions}>
              {lastWeekBudget && lastWeekBudget > 0 ? (
                <Pressable
                  onPress={handleQuickRepeatBudget}
                  style={[
                    styles.sundayBtn,
                    { backgroundColor: theme.accent },
                  ]}
                >
                  <Text
                    style={[styles.sundayBtnText, { color: theme.onAccent }]}
                  >
                    Repetir {formatCurrency(lastWeekBudget)}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setBudgetModalVisible(true)}
                style={[
                  styles.sundayBtn,
                  {
                    backgroundColor: theme.surfaceMuted,
                    borderColor: theme.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.sundayBtnText, { color: theme.text }]}>
                  Asignar monto
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {periodMode === 'week' && weekSummary ? (
          <View style={styles.summaryRow}>
            <Pressable
              onPress={() => setBudgetModalVisible(true)}
              style={({ pressed }) => [
                styles.summaryCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.summaryLeft}>
                <Text
                  style={[styles.summaryLabel, { color: theme.textSecondary }]}
                >
                  Disponible
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.summaryValue,
                    {
                      color: weekSummary.isOverspent
                        ? theme.danger
                        : theme.text,
                    },
                  ]}
                >
                  {formatCurrency(weekSummary.available)}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.summaryMeta, { color: theme.accent }]}
                >
                  {weekSummary.hasBudget
                    ? `+ Saldo (${formatCurrency(weekSummary.totalBudget)})`
                    : '+ Asignar presupuesto'}
                </Text>
              </View>
              <ProgressRing
                ratio={weekSummary.usedRatio}
                isDanger={weekSummary.isOverspent}
                size={48}
                strokeWidth={5}
                label={
                  weekSummary.hasBudget
                    ? `${Math.round(weekSummary.usedRatio * 100)}%`
                    : '0%'
                }
              />
            </Pressable>

            <Pressable
              onPress={() => router.push('/savings')}
              style={({ pressed }) => [
                styles.summaryCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.summaryLeft}>
                <Text
                  style={[styles.summaryLabel, { color: theme.textSecondary }]}
                >
                  Ahorro
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.summaryValue,
                    {
                      color:
                        savingsBalance < 0 ? theme.danger : theme.text,
                    },
                  ]}
                >
                  {formatCurrency(savingsBalance)}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.summaryMeta, { color: theme.textMuted }]}
                >
                  Ver historial →
                </Text>
              </View>
              <View
                style={[
                  styles.savingsBadgeIcon,
                  { backgroundColor: theme.accentSoft },
                ]}
              >
                <Ionicons
                  name="wallet-outline"
                  size={20}
                  color={theme.accent}
                />
              </View>
            </Pressable>
          </View>
        ) : monthSummary ? (
          <View style={styles.summaryRow}>
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.summaryLeft}>
                <Text
                  style={[styles.summaryLabel, { color: theme.textSecondary }]}
                >
                  Gastado del mes
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.summaryValue, { color: theme.text }]}
                >
                  {formatCurrency(monthSummary.totalSpent)}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.summaryMeta, { color: theme.textMuted }]}
                >
                  Sem. {formatCurrency(monthSummary.weeklySpent)} · Ah.{' '}
                  {formatCurrency(monthSummary.savingsSpent)}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => router.push('/savings')}
              style={({ pressed }) => [
                styles.summaryCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.summaryLeft}>
                <Text
                  style={[styles.summaryLabel, { color: theme.textSecondary }]}
                >
                  Entró a ahorro
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.summaryValue, { color: theme.accent }]}
                >
                  +{formatCurrency(monthSummary.totalAddedToSavings)}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.summaryMeta, { color: theme.textMuted }]}
                >
                  Saldo: {formatCurrency(savingsBalance)}
                </Text>
              </View>
            </Pressable>
          </View>
        ) : null}

        {viewMode === 'chart' ? (
          <View style={styles.sectionStack}>
            <View
              style={[
                styles.chartCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <DonutChart
                segments={breakdown}
                totalSpent={totalSpent}
                centerLabel={periodMode === 'week' ? 'Gastado' : 'Total mes'}
                centerSubtitle={
                  periodMode === 'week' && weekSummary && weekSummary.totalBudget > 0
                    ? `de ${formatCurrency(weekSummary.totalBudget)}`
                    : periodMode === 'month' && monthSummary && monthSummary.totalBudgeted > 0
                    ? `Presup. ${formatCurrency(monthSummary.totalBudgeted)}`
                    : undefined
                }
              />
            </View>

            <Text
              style={[styles.blockTitle, { color: theme.textSecondary }]}
            >
              Por categoría
            </Text>
            <CategoryBreakdownList
              items={breakdown}
              onSelectCategory={(catId) => {
                setFilterCategoryId(catId);
                setViewMode('expenses');
              }}
            />
          </View>
        ) : (
          <GroupedExpensesList
            expenses={expenses}
            categories={allCategories}
            filterCategoryId={filterCategoryId}
            onClearFilter={() => setFilterCategoryId(null)}
            onSelectExpense={(exp) => {
              setEditingExpense(exp);
              setExpenseModalVisible(true);
            }}
          />
        )}
      </ScrollView>

      <Pressable
        onPress={() => {
          setEditingExpense(null);
          setExpenseModalVisible(true);
        }}
        accessibilityLabel="Nuevo gasto"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: theme.accent,
            bottom: Math.max(20, insets.bottom + 16),
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Ionicons name="add" size={28} color={theme.onAccent} />
      </Pressable>

      <ExpenseModal
        visible={expenseModalVisible}
        categories={activeCategories}
        editingExpense={editingExpense}
        weeklyAvailable={weekSummary?.available ?? 0}
        savingsBalance={savingsBalance}
        defaultSpentAt={defaultSpentAt}
        onClose={() => {
          setExpenseModalVisible(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
      />

      <BudgetModal
        visible={budgetModalVisible}
        weekId={selectedWeekId}
        initialBudget={weekSummary?.initialBudget ?? 0}
        additionsTotal={weekSummary?.additionsTotal ?? 0}
        lastWeekInitialBudget={lastWeekBudget}
        additions={additions}
        onClose={() => setBudgetModalVisible(false)}
        onSaveInitial={handleSaveInitialBudget}
        onAddMoney={handleAddBudgetMoney}
        onDeleteAddition={handleDeleteAddition}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  noticeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  noticeText: {
    fontSize: 13,
    flex: 1,
  },
  sundayBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sundayTextCol: {
    gap: 2,
  },
  sundayTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sundaySub: {
    fontSize: 13,
  },
  sundayActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sundayBtn: {
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  sundayBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryLeft: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryMeta: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  savingsBadgeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionStack: {
    gap: 12,
  },
  chartCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  blockTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
  },
});
