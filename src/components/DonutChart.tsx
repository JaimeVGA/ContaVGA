import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { formatCurrency } from '../domain/dates';
import { useTheme } from '../theme/themes';
import type { CategoryBreakdown } from '../types/models';

interface DonutChartProps {
  segments: CategoryBreakdown[];
  totalSpent: number;
  centerLabel?: string;
  centerSubtitle?: string;
  size?: number;
  strokeWidth?: number;
}

export function DonutChart({
  segments,
  totalSpent,
  centerLabel = 'Gastado',
  centerSubtitle,
  size = 198,
  strokeWidth = 22,
}: DonutChartProps) {
  const { theme } = useTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const hasData = totalSpent > 0 && segments.length > 0;
  const gap = segments.length > 1 ? 3 : 0;

  let cumulativeLength = 0;
  const slices = hasData
    ? segments.map((seg) => {
        const rawLength = (seg.totalAmount / totalSpent) * circumference;
        const arcLength = Math.max(2, rawLength - gap);
        const offset = cumulativeLength;
        cumulativeLength += rawLength;
        return {
          key: seg.categoryId,
          color: seg.color,
          arcLength,
          offset,
        };
      })
    : [];

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={theme.track}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={radius - strokeWidth * 0.85}
          stroke={theme.border}
          strokeWidth={1}
          strokeDasharray="3 4"
          fill="none"
        />
        {slices.map((slice) => (
          <Circle
            key={slice.key}
            cx={center}
            cy={center}
            r={radius}
            stroke={slice.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${slice.arcLength} ${circumference}`}
            strokeDashoffset={-slice.offset}
            strokeLinecap="butt"
            fill="none"
            rotation={-90}
            origin={`${center}, ${center}`}
          />
        ))}
      </Svg>

      <View style={styles.centerContent}>
        <Text style={[styles.caption, { color: theme.textSecondary }]}>
          {centerLabel}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.totalText, { color: theme.text }]}
        >
          {formatCurrency(totalSpent)}
        </Text>
        {centerSubtitle ? (
          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: theme.textMuted }]}
          >
            {centerSubtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  centerContent: {
    position: 'absolute',
    width: '62%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  totalText: {
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },
});
