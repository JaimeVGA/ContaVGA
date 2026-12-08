import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCurrency, formatShortDateTime } from '../domain/dates';
import { useTheme, withAlpha } from '../theme/themes';
import type { Category, Expense } from '../types/models';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface GroupedExpensesListProps {
  expenses: Expense[];
  categories: Category[];
  filterCategoryId?: string | null;
  onClearFilter?: () => void;
  onSelectExpense: (expense: Expense) => void;
}

interface ExpenseSection {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  items: Expense[];
}

export function GroupedExpensesList({
  expenses,
  categories,
  filterCategoryId,
  onClearFilter,
  onSelectExpense,
}: GroupedExpensesListProps) {
  const { theme } = useTheme();
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const filtered = filterCategoryId
    ? expenses.filter((e) => e.categoryId === filterCategoryId)
    : expenses;

  const sectionMap = new Map<string, ExpenseSection>();
  for (const exp of filtered) {
    const cat = catMap.get(exp.categoryId);
    const existing = sectionMap.get(exp.categoryId);
    if (existing) {
      existing.total += exp.amount;
      existing.items.push(exp);
    } else {
      sectionMap.set(exp.categoryId, {
        categoryId: exp.categoryId,
        name: cat?.name ?? 'Sin categoría',
        icon: cat?.icon ?? 'pricetag-outline',
        color: cat?.color ?? '#9CA3AF',
        total: exp.amount,
        items: [exp],
      });
    }
  }

  const sections = Array.from(sectionMap.values()).sort(
    (a, b) => b.total - a.total
  );

  const activeFilterCat = filterCategoryId ? catMap.get(filterCategoryId) : null;

  return (
    <View style={styles.container}>
      {filterCategoryId && activeFilterCat ? (
        <View style={styles.filterRow}>
          <Pressable
            onPress={onClearFilter}
            style={[
              styles.filterChip,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Text style={[styles.filterText, { color: theme.accent }]}>
              Sección: {activeFilterCat.name}
            </Text>
            <Ionicons name="close-circle" size={16} color={theme.accent} />
          </Pressable>
        </View>
      ) : null}

      {sections.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Ionicons
            name="wallet-outline"
            size={28}
            color={theme.textMuted}
          />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            No hay gastos en este periodo
          </Text>
          <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
            Usa el botón + para registrar un gasto en segundos.
          </Text>
        </View>
      ) : (
        sections.map((section) => (
          <View
            key={section.categoryId}
            style={[
              styles.sectionCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View
              style={[
                styles.sectionHeader,
                { borderBottomColor: theme.border },
              ]}
            >
              <View style={styles.sectionTitleGroup}>
                <View
                  style={[
                    styles.sectionIcon,
                    {
                      backgroundColor: withAlpha(
                        section.color,
                        theme.isDark ? 0.22 : 0.14
                      ),
                    },
                  ]}
                >
                  <Ionicons
                    name={section.icon as IoniconName}
                    size={17}
                    color={section.color}
                  />
                </View>
                <Text style={[styles.sectionName, { color: theme.text }]}>
                  {section.name}
                </Text>
              </View>
              <Text style={[styles.sectionTotal, { color: theme.text }]}>
                {formatCurrency(section.total)}
              </Text>
            </View>

            {section.items.map((exp, idx) => (
              <Pressable
                key={exp.id}
                onPress={() => onSelectExpense(exp)}
                style={({ pressed }) => [
                  styles.expenseRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.border,
                  },
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <View style={styles.rowLeft}>
                  <Text
                    numberOfLines={1}
                    style={[styles.expenseTitle, { color: theme.text }]}
                  >
                    {exp.note?.trim() || section.name}
                  </Text>
                  <View style={styles.metaRow}>
                    <Text
                      style={[styles.expenseDate, { color: theme.textMuted }]}
                    >
                      {formatShortDateTime(exp.spentAt)}
                    </Text>
                    {exp.source === 'savings' ? (
                      <View
                        style={[
                          styles.savingsBadge,
                          { backgroundColor: theme.accentSoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.savingsBadgeText,
                            { color: theme.accent },
                          ]}
                        >
                          Ahorro
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <View style={styles.rowRight}>
                  <Text style={[styles.expenseAmount, { color: theme.text }]}>
                    {formatCurrency(exp.amount)}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={theme.textMuted}
                  />
                </View>
              </Pressable>
            ))}
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  filterRow: {
    flexDirection: 'row',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionName: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionTotal: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowLeft: {
    flex: 1,
    marginRight: 10,
  },
  expenseTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  expenseDate: {
    fontSize: 12,
  },
  savingsBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  savingsBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  expenseAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
});
