import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import { useCategoryName } from '@/lib/categories';
import { shiftedRange, useDateFormat, type Period } from '@/lib/dates';
import { formatAmount } from '@/lib/format';
import { spentByCategory, totalsInRange } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, withAlpha } from '@/theme/tokens';

const PERIOD_LABEL = {
  week: 'reports.thisWeek',
  month: 'reports.thisMonth',
  year: 'reports.thisYear',
} as const satisfies Record<Period, string>;

/** Bars shown in the trend chart. Older periods are reached a page of this many at a time. */
const TREND_BARS = 6;
const TREND_HEIGHT = 96;

/** Spending for a week, month or year, compared with the periods around it and broken down by category. */
export default function Reports() {
  const { t } = useTranslation();
  const { colors, category: categoryColor } = useTheme();
  const format = useDateFormat();
  const categoryName = useCategoryName();
  const currency = useSettings((s) => s.currency);
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);

  const [period, setPeriod] = useState<Period>('month');
  /** 0 is the current period, -1 the one before it, and so on. */
  const [offset, setOffset] = useState(0);
  // Refreshed whenever the tab is shown again, so "this week" stays right past midnight.
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));

  const range = useMemo(() => shiftedRange(period, offset, now), [period, offset, now]);

  const { total, rows } = useMemo(() => {
    const spent = spentByCategory(transactions, range.start, range.end);
    let sum = 0;
    const list = [...spent.entries()]
      .map(([categoryId, amount]) => {
        sum += amount;
        return { categoryId, amount, category: categories.find((c) => c.id === categoryId) };
      })
      .sort((a, b) => b.amount - a.amount);
    return { total: sum, rows: list };
  }, [transactions, categories, range]);

  const trend = useMemo(() => {
    // Pages are fixed (0 to -5, -6 to -11, ...) so the bars do not slide while stepping through them.
    const newest = -Math.floor(-offset / TREND_BARS) * TREND_BARS;
    const bars = Array.from({ length: TREND_BARS }, (_, index) => {
      const barOffset = newest - (TREND_BARS - 1) + index;
      const { start, end } = shiftedRange(period, barOffset, now);
      return { offset: barOffset, start, end, spent: totalsInRange(transactions, start, end).spent };
    });
    return { bars, max: Math.max(...bars.map((bar) => bar.spent)) };
  }, [transactions, period, offset, now]);

  const rangeLabel = (start: number, end: number) =>
    period === 'week'
      ? format.dayRange(start, end)
      : period === 'month'
        ? format.monthTitle(start)
        : String(new Date(start).getFullYear());

  const barLabel = (start: number) => {
    const date = new Date(start);
    if (period === 'week') return `${date.getDate()}/${date.getMonth() + 1}`;
    if (period === 'month') return format.monthShort(start);
    return String(date.getFullYear());
  };

  const changePeriod = (next: Period) => {
    setPeriod(next);
    setOffset(0);
  };

  return (
    <Screen contentStyle={styles.content}>
      <Header title={t('reports.title')} />
      <SegmentedControl<Period>
        value={period}
        onChange={changePeriod}
        options={[
          { value: 'week', label: t('reports.week') },
          { value: 'month', label: t('reports.month') },
          { value: 'year', label: t('reports.year') },
        ]}
      />

      <View style={styles.stepper}>
        <IconButton icon="back" label={t('reports.previous')} onPress={() => setOffset(offset - 1)} />
        <Txt weight="semibold" align="center" style={styles.flex} numberOfLines={1}>
          {offset === 0 ? t(PERIOD_LABEL[period]) : rangeLabel(range.start, range.end)}
        </Txt>
        <IconButton
          icon="chevron"
          label={t('reports.next')}
          disabled={offset >= 0}
          onPress={() => setOffset(offset + 1)}
        />
      </View>

      <Card size="large" style={styles.summary}>
        <Txt variant="label" color="muted">
          {t('reports.totalSpent')}
        </Txt>
        <AmountText amount={total} size="hero" decimals="always" style={styles.start} />
        {total > 0 ? (
          // One segment per category, widest first; the list below is its legend.
          <View style={[styles.stack, { backgroundColor: colors.surface2 }]}>
            {rows.map((row) => (
              <View
                key={row.categoryId ?? 'none'}
                style={{
                  flex: row.amount,
                  backgroundColor: row.category ? categoryColor[row.category.color] : colors.muted,
                }}
              />
            ))}
          </View>
        ) : null}
      </Card>

      <Card style={styles.trendCard}>
        <Txt variant="label" color="muted">
          {t('reports.trend')}
        </Txt>
        {/* One bar per period, oldest first; tapping a bar selects that period. */}
        <View style={styles.trend}>
          {trend.bars.map((bar) => {
            const selected = bar.offset === offset;
            const height = trend.max > 0 ? Math.max((bar.spent / trend.max) * TREND_HEIGHT, bar.spent > 0 ? 3 : 0) : 0;
            return (
              <Pressable
                key={bar.offset}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${rangeLabel(bar.start, bar.end)}: ${formatAmount(bar.spent, currency)}`}
                onPress={() => setOffset(bar.offset)}
                style={styles.barSlot}>
                <View style={[styles.barArea, { borderBottomColor: colors.line }]}>
                  <View
                    style={[
                      styles.bar,
                      { height, backgroundColor: selected ? colors.accent : withAlpha(colors.muted, 0.45) },
                    ]}
                  />
                </View>
                <Txt
                  variant="caption"
                  weight={selected ? 'semibold' : 'regular'}
                  color={selected ? 'text' : 'muted'}
                  numberOfLines={1}>
                  {barLabel(bar.start)}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {rows.length === 0 ? (
        <Card style={styles.empty}>
          <Txt weight="medium" color="muted">
            {t('reports.empty')}
          </Txt>
        </Card>
      ) : (
        <Card style={styles.list}>
          {rows.map((row) => {
            const share = total > 0 ? row.amount / total : 0;
            const tint = row.category ? categoryColor[row.category.color] : colors.muted;
            return (
              <View key={row.categoryId ?? 'none'} style={styles.row}>
                {row.category ? (
                  <CategoryChip color={row.category.color} icon={row.category.icon} />
                ) : (
                  <CategoryChip color="none" icon="tag" />
                )}
                <View style={styles.rowBody}>
                  <View style={styles.between}>
                    <Txt weight="medium" numberOfLines={1} style={styles.flex}>
                      {categoryName(row.category)}
                    </Txt>
                    <AmountText amount={row.amount} decimals="always" />
                  </View>
                  <View style={styles.between}>
                    <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
                      <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: tint }]} />
                    </View>
                    <Txt variant="caption" color="muted" style={styles.percent}>
                      {Math.round(share * 100)}%
                    </Txt>
                  </View>
                </View>
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summary: { gap: 10 },
  // Amounts are left-to-right text; this keeps them on the leading edge in both directions.
  start: { alignSelf: 'flex-start' },
  stack: { flexDirection: 'row', height: 10, borderRadius: radius.pill, overflow: 'hidden', gap: 2 },
  trendCard: { gap: 12 },
  trend: { flexDirection: 'row', gap: 8 },
  barSlot: { flex: 1, alignItems: 'center', gap: 6 },
  barArea: {
    alignSelf: 'stretch',
    height: TREND_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bar: { width: '70%', maxWidth: 36, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  empty: { alignItems: 'center', paddingVertical: 32 },
  list: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBody: { flex: 1, gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  track: { flex: 1, flexDirection: 'row', height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  percent: { minWidth: 34, textAlign: 'right' },
});
