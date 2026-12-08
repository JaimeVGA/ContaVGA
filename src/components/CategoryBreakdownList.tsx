import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCurrency } from '../domain/dates';
import { useTheme, withAlpha } from '../theme/themes';
import type { CategoryBreakdown } from '../types/models';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface CategoryBreakdownListProps {
  items: CategoryBreakdown[];
  onSelectCategory?: (categoryId: string) => void;
  emptyTitle?: string;
  emptySubtitle?: string;
}

export function CategoryBreakdownList({
  items,
  onSelectCategory,
  emptyTitle = 'Sin gastos registrados',
  emptySubtitle = 'Toca el botón + para registrar tu primer gasto.',
}: CategoryBreakdownListProps) {
  const { theme } = useTheme();

  if (items.length === 0) {
    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Ionicons
          name="receipt-outline"
          size={28}
          color={theme.textMuted}
        />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>
          {emptyTitle}
        </Text>
        <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
          {emptySubtitle}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {items.map((item) => (
        <Pressable
          key={item.categoryId}
          onPress={() => onSelectCategory?.(item.categoryId)}
          style={({ pressed }) => [
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <View style={styles.left}>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: withAlpha(
                    item.color,
                    theme.isDark ? 0.22 : 0.14
                  ),
                },
              ]}
            >
              <Ionicons
                name={item.icon as IoniconName}
                size={20}
                color={item.color}
              />
            </View>
            <View style={styles.textGroup}>
              <Text style={[styles.name, { color: theme.text }]}>
                {item.name}
              </Text>
              <Text style={[styles.count, { color: theme.textMuted }]}>
                {item.expenseCount === 1
                  ? '1 gasto'
                  : `${item.expenseCount} gastos`}
              </Text>
            </View>
          </View>

          <View style={styles.right}>
            <Text style={[styles.amount, { color: theme.text }]}>
              {formatCurrency(item.totalAmount)}
            </Text>
            <Text style={[styles.percent, { color: theme.textSecondary }]}>
              {Math.round(item.percentage)}%
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textGroup: {
    flex: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: '600',
  },
  count: {
    fontSize: 12,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
    marginLeft: 10,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  percent: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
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
