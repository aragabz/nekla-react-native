import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { showToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { fileDate } from '@/lib/backup';
import { useCategoryName } from '@/lib/categories';
import { sameSpanLastYear, shiftedRange, useDateFormat, type Period } from '@/lib/dates';
import { percentages, useFormatter } from '@/lib/format';
import { exportReportPdf } from '@/lib/report';
import { spentByCategory, totalsInRange } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, withAlpha } from '@/theme/tokens';

const PERIOD_LABEL = {
  week: 'reports.thisWeek',
  month: 'reports.thisMonth',
  year: 'reports.thisYear',
} as const satisfies Record<Period, string>;

const EMPTY_LABEL = {
  week: 'reports.emptyWeek',
  month: 'reports.emptyMonth',
  year: 'reports.emptyYear',
} as const satisfies Record<Period, string>;

const TREND_LABEL = {
  week: 'reports.trendWeeks',
  month: 'reports.trendMonths',
  year: 'reports.trendYears',
} as const satisfies Record<Period, string>;

/** Bars shown in the trend chart. Older periods are reached a page of this many at a time. */
const TREND_BARS = 6;
const TREND_HEIGHT = 96;

/** Spending for a week, month or year, compared with the period before it and broken down by category. */
export default function Reports() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, category: categoryColor } = useTheme();
  const format = useDateFormat();
  const f = useFormatter();
  const categoryName = useCategoryName();
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);
  const accounts = useData((s) => s.accounts);

  const [period, setPeriod] = useState<Period>('month');
  /** 0 is the current period, -1 the one before it, and so on. */
  const [offset, setOffset] = useState(0);
  const [exporting, setExporting] = useState(false);
  // Refreshed whenever the tab is shown again, so "this week" stays right past midnight.
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));

  const range = useMemo(() => shiftedRange(period, offset, now), [period, offset, now]);

  const { total, rows } = useMemo(() => {
    const spent = [...spentByCategory(transactions, range.start, range.end).entries()]
      .map(([categoryId, amount]) => ({ categoryId, amount, category: categories.find((c) => c.id === categoryId) }))
      .sort((a, b) => b.amount - a.amount);
    const shares = percentages(spent.map((row) => row.amount));
    return {
      total: spent.reduce((sum, row) => sum + row.amount, 0),
      rows: spent.map((row, index) => ({ ...row, percent: shares[index] })),
    };
  }, [transactions, categories, range]);

  const comparison = useMemo(() => {
    // The current year compares with the same part of last year; other periods with the whole period before.
    const span =
      period === 'year' && offset === 0 ? sameSpanLastYear(now) : shiftedRange(period, offset - 1, now);
    return { span, spent: totalsInRange(transactions, span.start, span.end).spent };
  }, [transactions, period, offset, now]);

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
    if (period === 'week') {
      return f.language === 'ar' ? `${date.getDate()}/${date.getMonth() + 1}` : `${format.monthShort(start)} ${date.getDate()}`;
    }
    if (period === 'month') return format.monthShort(start);
    return String(date.getFullYear());
  };

  const totalLabel =
    period === 'year' && offset === 0
      ? t('reports.totalYear', { period: rangeLabel(range.start, range.end) })
      : t('reports.total', {
          period: period === 'month' ? format.monthName(range.start) : rangeLabel(range.start, range.end),
        });

  const comparisonLine = (() => {
    const previous = comparison.spent;
    if (previous <= 0) return null;
    const periodName =
      period === 'week' && offset === 0
        ? t('reports.lastWeek')
        : period === 'month'
          ? format.monthName(comparison.span.start)
          : period === 'year' && offset === 0
            ? t('reports.samePeriod', { year: new Date(comparison.span.start).getFullYear() })
            : rangeLabel(comparison.span.start, comparison.span.end);
    const amount = f.inline(previous);
    if (total === previous) return { text: t('reports.same', { period: periodName, amount }), up: null };
    const percent = f.percent(Math.round((Math.abs(total - previous) / previous) * 100));
    const up = total > previous;
    return { text: t(up ? 'reports.more' : 'reports.less', { percent, period: periodName, amount }), up };
  })();

  const changePeriod = (next: Period) => {
    setPeriod(next);
    setOffset(0);
  };

  const exportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const start = new Date(range.start);
      const suffix =
        period === 'year'
          ? String(start.getFullYear())
          : period === 'month'
            ? fileDate(start).slice(0, 7)
            : fileDate(start);
      const written = await exportReportPdf(
        {
          periodLabel: rangeLabel(range.start, range.end),
          fileSuffix: suffix,
          start: range.start,
          end: range.end,
          transactions,
          categories,
          accounts,
        },
        t,
        f,
        format,
        'expenses',
      );
      if (!written) showToast(t('pdf.nothingToExport'));
    } catch {
      showToast(t('pdf.failed'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <Header
        title={t('reports.title')}
        action={
          <IconButton icon="download" label={t('pdf.export')} disabled={exporting} onPress={() => void exportPdf()} />
        }
      />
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
          {totalLabel}
        </Txt>
        <AmountText amount={total} size="hero" style={styles.start} />
        {comparisonLine ? (
          <View style={styles.comparison}>
            {comparisonLine.up != null ? (
              <Icon
                name={comparisonLine.up ? 'trendUp' : 'trendDown'}
                color={comparisonLine.up ? colors.warn : colors.text}
                size={16}
              />
            ) : null}
            <Txt variant="label" color={comparisonLine.up ? 'warn' : 'muted'} style={styles.flex}>
              {comparisonLine.text}
            </Txt>
          </View>
        ) : null}
        {total > 0 ? (
          // One segment per category, widest first; the list below is its legend.
          <View
            style={[styles.stack, { backgroundColor: colors.surface2 }]}
            accessible
            accessibilityLabel={t('reports.split')}>
            {rows.map((row) => (
              <View
                key={row.categoryId ?? 'none'}
                style={{
                  flex: row.amount,
                  backgroundColor: categoryColor[row.category?.color ?? 'other'],
                }}
              />
            ))}
          </View>
        ) : null}
      </Card>

      <Card style={styles.trendCard}>
        <Txt variant="label" color="muted">
          {t(TREND_LABEL[period], { n: f.integer(TREND_BARS) })}
        </Txt>
        {/* One bar per period, oldest first in reading order; tapping a bar selects that period. */}
        <View style={styles.trend}>
          {trend.bars.map((bar) => {
            const selected = bar.offset === offset;
            const height = trend.max > 0 ? Math.max((bar.spent / trend.max) * TREND_HEIGHT, bar.spent > 0 ? 3 : 0) : 0;
            return (
              <Pressable
                key={bar.offset}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${rangeLabel(bar.start, bar.end)}: ${f.money(bar.spent)}`}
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

      {period === 'year' ? (
        <Card padding={0} style={styles.yearCard}>
          <ListRow
            leading={<Icon name="calendar" color={colors.muted} size={22} />}
            title={t('year.open')}
            subtitle={t('year.openSub')}
            chevron
            onPress={() =>
              router.push({ pathname: '/year', params: { year: String(new Date(range.start).getFullYear()) } })
            }
          />
        </Card>
      ) : null}

      {rows.length === 0 ? (
        <Card style={styles.empty}>
          <Txt weight="medium" color="muted">
            {offset === 0 ? t(EMPTY_LABEL[period]) : t('reports.empty')}
          </Txt>
        </Card>
      ) : (
        <Card style={styles.list}>
          {rows.map((row) => (
            <View key={row.categoryId ?? 'none'} style={styles.row}>
              {row.category ? (
                <CategoryChip color={row.category.color} icon={row.category.icon} />
              ) : (
                <CategoryChip color="none" icon="other" />
              )}
              <View style={styles.rowBody}>
                <View style={styles.between}>
                  <Txt weight="medium" numberOfLines={1} style={styles.flex}>
                    {categoryName(row.category)}
                  </Txt>
                  <AmountText amount={row.amount} />
                </View>
                <View style={styles.between}>
                  <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${row.percent}%`,
                          backgroundColor: categoryColor[row.category?.color ?? 'other'],
                        },
                      ]}
                    />
                  </View>
                  <Txt variant="caption" color="muted" style={styles.percent}>
                    {f.percent(row.percent)}
                  </Txt>
                </View>
              </View>
            </View>
          ))}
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
  comparison: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
  yearCard: { paddingHorizontal: 14, paddingVertical: 4 },
  empty: { alignItems: 'center', paddingVertical: 32 },
  list: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBody: { flex: 1, gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  track: { flex: 1, flexDirection: 'row', height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  percent: { minWidth: 40 },
});
