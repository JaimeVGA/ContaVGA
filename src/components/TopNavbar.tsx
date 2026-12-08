import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/themes';

export type ViewMode = 'chart' | 'expenses';
export type PeriodMode = 'week' | 'month';

interface TopNavbarProps {
  viewMode: ViewMode;
  periodMode: PeriodMode;
  rangeLabel: string;
  isCurrentPeriod: boolean;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangePeriodMode: (mode: PeriodMode) => void;
  onPrevRange: () => void;
  onNextRange: () => void;
  onJumpToday: () => void;
  onOpenSettings: () => void;
}

export function TopNavbar({
  viewMode,
  periodMode,
  rangeLabel,
  isCurrentPeriod,
  onChangeViewMode,
  onChangePeriodMode,
  onPrevRange,
  onNextRange,
  onJumpToday,
  onOpenSettings,
}: TopNavbarProps) {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <View style={styles.brandRow}>
        <View style={styles.brandLeft}>
          <View
            style={[styles.brandDot, { backgroundColor: theme.accent }]}
          />
          <Text style={[styles.brandTitle, { color: theme.text }]}>
            ContaVGA
          </Text>
        </View>

        <Pressable
          onPress={onOpenSettings}
          accessibilityLabel="Configuración"
          hitSlop={8}
          style={({ pressed }) => [
            styles.iconButton,
            {
              backgroundColor: theme.surfaceMuted,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons name="settings-outline" size={20} color={theme.text} />
        </Pressable>
      </View>

      <View style={styles.controlsRow}>
        <View
          style={[
            styles.segmentedGroup,
            { backgroundColor: theme.surfaceMuted },
          ]}
        >
          <Pressable
            onPress={() => onChangeViewMode('chart')}
            style={[
              styles.segmentPill,
              viewMode === 'chart' && {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Ionicons
              name="pie-chart-outline"
              size={14}
              color={viewMode === 'chart' ? theme.accent : theme.textSecondary}
            />
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    viewMode === 'chart' ? theme.text : theme.textSecondary,
                  fontWeight: viewMode === 'chart' ? '700' : '500',
                },
              ]}
            >
              Gráfica
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onChangeViewMode('expenses')}
            style={[
              styles.segmentPill,
              viewMode === 'expenses' && {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Ionicons
              name="list-outline"
              size={14}
              color={
                viewMode === 'expenses' ? theme.accent : theme.textSecondary
              }
            />
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    viewMode === 'expenses' ? theme.text : theme.textSecondary,
                  fontWeight: viewMode === 'expenses' ? '700' : '500',
                },
              ]}
            >
              Gastos
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.segmentedGroup,
            { backgroundColor: theme.surfaceMuted },
          ]}
        >
          <Pressable
            onPress={() => onChangePeriodMode('week')}
            style={[
              styles.segmentPill,
              periodMode === 'week' && {
                backgroundColor: theme.accent,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    periodMode === 'week' ? theme.onAccent : theme.textSecondary,
                  fontWeight: periodMode === 'week' ? '700' : '500',
                },
              ]}
            >
              Semana
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onChangePeriodMode('month')}
            style={[
              styles.segmentPill,
              periodMode === 'month' && {
                backgroundColor: theme.accent,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    periodMode === 'month'
                      ? theme.onAccent
                      : theme.textSecondary,
                  fontWeight: periodMode === 'month' ? '700' : '500',
                },
              ]}
            >
              Mes
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.rangeRow}>
        <Pressable
          onPress={onPrevRange}
          accessibilityLabel="Periodo anterior"
          hitSlop={8}
          style={({ pressed }) => [
            styles.navArrow,
            {
              backgroundColor: theme.surfaceMuted,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-back" size={18} color={theme.text} />
        </Pressable>

        <Pressable
          onPress={onJumpToday}
          disabled={isCurrentPeriod}
          style={styles.rangeLabelWrap}
        >
          <Text style={[styles.rangeLabel, { color: theme.text }]}>
            {rangeLabel}
          </Text>
          {!isCurrentPeriod ? (
            <Text style={[styles.jumpHint, { color: theme.accent }]}>
              Volver a actual
            </Text>
          ) : null}
        </Pressable>

        <Pressable
          onPress={onNextRange}
          accessibilityLabel="Periodo siguiente"
          hitSlop={8}
          style={({ pressed }) => [
            styles.navArrow,
            {
              backgroundColor: theme.surfaceMuted,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-forward" size={18} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  brandTitle: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  segmentedGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  segmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 13,
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  navArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeLabelWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  jumpHint: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
});
