import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { PillLink } from '@/components/PillLink';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { TransactionRow } from '@/components/TransactionRow';
import { Txt } from '@/components/Txt';
import { daysLeftInMonth, periodRange, useDateFormat } from '@/lib/dates';
import { formatAmount } from '@/lib/format';
import { totalsInRange } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

const RECENT_COUNT = 4;

export default function Home() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const format = useDateFormat();
  const currency = useSettings((s) => s.currency);
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);
  const budget = useData((s) => s.overallBudget);

  // Refreshed whenever Home is shown again, so the month and days left stay right past midnight.
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  const { spent, income } = useMemo(() => {
    const { start, end } = periodRange('month', now);
    return totalsInRange(transactions, start, end);
  }, [transactions, now]);

  const hasBudget = budget != null && budget > 0;
  const over = hasBudget && spent > budget;
  const percent = hasBudget ? Math.round((spent / budget) * 100) : 0;
  const daysLeft = daysLeftInMonth(now);
  const recent = transactions.slice(0, RECENT_COUNT);

  return (
    <Screen contentStyle={styles.content}>
      <Header
        title={format.monthTitle(now)}
        action={<IconButton icon="settings" label={t('home.settings')} onPress={() => router.push('/settings')} />}
      />

      <Card size="large" style={styles.summary}>
        <Txt variant="label" color="muted">
          {t('home.spentThisMonth')}
        </Txt>
        <AmountText amount={spent} size="hero" decimals="always" style={styles.start} />
        {hasBudget ? (
          <>
            <ProgressBar value={spent / budget} over={over} />
            <View style={styles.between}>
              <Txt variant="label" weight="medium" color={over ? 'warn' : 'muted'} style={styles.flex}>
                {over
                  ? t('home.overBudget', { amount: formatAmount(spent - budget, currency) })
                  : t('home.percentOfBudget', { percent })}
              </Txt>
              <Txt variant="label" color="muted">
                {t(daysLeft === 1 ? 'home.dayLeft' : 'home.daysLeft', { count: daysLeft })}
              </Txt>
            </View>
          </>
        ) : (
          <View style={styles.between}>
            <Txt variant="label" color="muted" style={styles.flex}>
              {t('home.noBudget')}
            </Txt>
            <PillLink label={t('home.setBudget')} onPress={() => router.push('/settings/budget')} />
          </View>
        )}
      </Card>

      <View style={styles.pair}>
        <Card style={styles.small}>
          <Txt variant="label" color="muted">
            {t('home.income')}
          </Txt>
          <AmountText amount={income} size="medium" color="positiveText" style={styles.start} />
        </Card>
        <Card style={[styles.small, { backgroundColor: colors.accent, borderColor: colors.accent }]}>
          <Txt variant="label" color="onAccent">
            {t('home.leftToSpend')}
          </Txt>
          {hasBudget ? (
            <AmountText amount={Math.max(0, budget - spent)} size="medium" color="onAccent" style={styles.start} />
          ) : (
            <Txt variant="heading" color="onAccent">
              —
            </Txt>
          )}
        </Card>
      </View>

      <View style={styles.section}>
        <View style={styles.between}>
          <Txt variant="heading">{t('home.recent')}</Txt>
          <PillLink label={t('common.seeAll')} onPress={() => router.navigate('/activity')} />
        </View>
        <Card padding={12}>
          {recent.length === 0 ? (
            <View style={styles.empty}>
              <Txt weight="medium">{t('home.empty')}</Txt>
              <Txt variant="label" color="muted" align="center">
                {t('home.emptyHint')}
              </Txt>
            </View>
          ) : (
            recent.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                category={categories.find((c) => c.id === transaction.categoryId)}
              />
            ))
          )}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  summary: { gap: 10 },
  // Amounts are left-to-right text; this keeps them on the leading edge in both directions.
  start: { alignSelf: 'flex-start' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 12 },
  small: { flex: 1, gap: 6 },
  section: { gap: 12, marginTop: 8 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 24 },
});
