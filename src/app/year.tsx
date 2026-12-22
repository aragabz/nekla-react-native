import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { useCategoryName } from '@/lib/categories';
import { monthRange, useDateFormat } from '@/lib/dates';
import { MINOR_UNITS, percentages, useFormatter } from '@/lib/format';
import { exportReportPdf } from '@/lib/report';
import { spentByCategory, totalsInRange } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type MonthState = 'before' | 'future' | 'counted';

/**
 * One year at a glance: spent with the average per month, income, saved, a bar per month with the biggest one
 * marked, and the category split. Averages start at the first transaction: earlier months are muted and left out.
 */
export default function YearInReview() {
  const { t } = useTranslation();
  const { colors, category: categoryColor } = useTheme();
  const f = useFormatter();
  const format = useDateFormat();
  const categoryName = useCategoryName();
  const params = useLocalSearchParams<{ year?: string }>();
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);
  const accounts = useData((s) => s.accounts);

  const now = new Date();
  const thisYear = now.getFullYear();
  // Transactions are newest first, so the oldest is last.
  const first = transactions.length > 0 ? transactions[transactions.length - 1].date : null;
  const firstYear = first != null ? new Date(first).getFullYear() : thisYear;
  const [year, setYear] = useState(() => {
    const asked = Number(params.year);
    return Number.isInteger(asked) && asked >= firstYear && asked <= thisYear ? asked : thisYear;
  });
  const [exporting, setExporting] = useState(false);

  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();

  const data = useMemo(() => {
    const { spent, income } = totalsInRange(transactions, start, end);
    const months = Array.from({ length: 12 }, (_, month) => {
      const range = monthRange(year, month);
      const state: MonthState =
        year === thisYear && month > now.getMonth()
          ? 'future'
          : first == null || range.end <= first
            ? 'before'
            : 'counted';
      return { month, range, state, spent: totalsInRange(transactions, range.start, range.end).spent };
    });
    const counted = months.filter((m) => m.state === 'counted');
    // Introduced with "About", so it rounds to a whole unit.
    const average =
      counted.length > 0 ? Math.round(spent / counted.length / MINOR_UNITS) * MINOR_UNITS : 0;
    const max = Math.max(0, ...months.map((m) => m.spent));
    const biggest = max > 0 ? months.find((m) => m.spent === max) : undefined;
    const byCategory = [...spentByCategory(transactions, start, end).entries()]
      .map(([categoryId, amount]) => ({ categoryId, amount, category: categories.find((c) => c.id === categoryId) }))
      .sort((a, b) => b.amount - a.amount);
    const shares = percentages(byCategory.map((row) => row.amount));
    return {
      spent,
      income,
      months,
      average,
      max,
      biggest,
      rows: byCategory.map((row, index) => ({ ...row, percent: shares[index] })),
      empty: transactions.every((tx) => tx.date < start || tx.date >= end),
    };
    // `now` changes every render; the month only matters within a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, categories, year, start, end, first]);

  const saved = data.income - data.spent;

  const exportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const written = await exportReportPdf(
        { periodLabel: String(year), fileSuffix: String(year), start, end, transactions, categories, accounts },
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
        back
        title={t('year.title')}
        action={
          <IconButton icon="download" label={t('pdf.export')} disabled={exporting} onPress={() => void exportPdf()} />
        }
      />

      <View style={styles.stepper}>
        <IconButton
          icon="back"
          label={t('year.previous')}
          disabled={year <= firstYear}
          onPress={() => setYear(year - 1)}
        />
        <Txt weight="semibold" align="center" style={styles.flex}>
          {String(year)}
        </Txt>
        <IconButton icon="chevron" label={t('year.next')} disabled={year >= thisYear} onPress={() => setYear(year + 1)} />
      </View>

      {data.empty ? (
        <Card style={styles.empty}>
          <Txt weight="medium" color="muted" align="center">
            {t('year.empty', { year })}
          </Txt>
        </Card>
      ) : (
        <>
          <Card size="large" style={styles.summary}>
            <Txt variant="label" color="muted">
              {t('year.spent', { year })}
            </Txt>
            <AmountText amount={data.spent} size="hero" style={styles.start} />
            <Txt variant="label" color="muted">
              {t(year === thisYear ? 'year.averageSoFar' : 'year.average', { amount: f.inline(data.average) })}
            </Txt>
          </Card>

          {/* The two figures stack instead of breaking amounts when there is no room side by side. */}
          <View style={styles.pair}>
            <Card style={styles.small}>
              <Txt variant="label" color="muted">
                {t('year.income')}
              </Txt>
              <AmountText amount={data.income} size="medium" style={styles.start} />
            </Card>
            <Card style={styles.small}>
              <Txt variant="label" color={saved < 0 ? 'warn' : 'muted'}>
                {t(saved < 0 ? 'year.overspent' : 'year.saved')}
              </Txt>
              <AmountText amount={Math.abs(saved)} size="medium" color={saved < 0 ? 'warn' : 'text'} style={styles.start} />
            </Card>
          </View>

          <Card style={styles.months}>
            <Txt variant="label" weight="semibold" color="muted">
              {t('year.months')}
            </Txt>
            {data.months.map((m) => {
              const isBiggest = data.biggest?.month === m.month;
              const name = format.monthName(m.range.start);
              const value =
                m.state === 'future' ? t('year.notYet') : m.state === 'before' ? '—' : f.money(m.spent);
              const spoken =
                m.state === 'before' ? t('year.beforeStart') : m.state === 'future' ? t('year.notYet') : f.money(m.spent);
              return (
                <View key={m.month} style={styles.monthRow} accessible accessibilityLabel={`${name}: ${spoken}`}>
                  <Txt
                    variant="label"
                    weight={isBiggest ? 'semibold' : 'regular'}
                    color={m.state === 'counted' ? 'text' : 'muted'}
                    style={styles.monthName}
                    numberOfLines={1}>
                    {name}
                  </Txt>
                  <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
                    {data.max > 0 && m.spent > 0 ? (
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${(m.spent / data.max) * 100}%`,
                            backgroundColor: isBiggest ? colors.accent : colors.muted,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                  <Txt
                    variant="caption"
                    weight={isBiggest ? 'semibold' : 'regular'}
                    color={m.state === 'counted' ? 'text' : 'muted'}
                    style={styles.monthValue}
                    numberOfLines={1}>
                    {value}
                  </Txt>
                </View>
              );
            })}
            {data.biggest ? (
              <Txt variant="label" color="muted">
                {t('year.biggest', {
                  month: format.monthName(data.biggest.range.start),
                  amount: f.inline(data.biggest.spent),
                })}
              </Txt>
            ) : null}
          </Card>

          {data.rows.length > 0 ? (
            <Card style={styles.list}>
              <Txt variant="label" weight="semibold" color="muted">
                {t('year.categories')}
              </Txt>
              {data.rows.map((row) => (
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
                            { width: `${row.percent}%`, backgroundColor: categoryColor[row.category?.color ?? 'other'] },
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
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  empty: { alignItems: 'center', paddingVertical: 32 },
  summary: { gap: 8 },
  start: { alignSelf: 'flex-start' },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  small: { flexGrow: 1, flexBasis: 150, gap: 4, padding: 16 },
  months: { gap: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  monthName: { minWidth: 72 },
  monthValue: { minWidth: 84, writingDirection: 'ltr' },
  track: { flex: 1, flexDirection: 'row', height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  list: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBody: { flex: 1, gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  percent: { minWidth: 40 },
});
