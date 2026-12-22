import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AccountChips } from '@/components/AccountChips';
import { AmountText } from '@/components/AmountText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { PillLink } from '@/components/PillLink';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { TransactionRow } from '@/components/TransactionRow';
import { Txt } from '@/components/Txt';
import { daysLeftInMonth, periodRange, useDateFormat } from '@/lib/dates';
import { useFormatter } from '@/lib/format';
import { accountBalances, totalBalance, totalsInRange } from '@/lib/stats';
import { activeAccounts, useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';

const RECENT_COUNT = 5;
/** The bar turns the warning colour from this share of the budget. */
const WARN_AT = 0.8;

export default function Home() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const format = useDateFormat();
  const f = useFormatter();
  const transactions = useData((s) => s.transactions);
  const transfers = useData((s) => s.transfers);
  const categories = useData((s) => s.categories);
  const accounts = useData((s) => s.accounts);
  const budget = useData((s) => s.overallBudget);

  // Refreshed whenever Home is shown again, so the month and days left stay right past midnight.
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  const { spent, income } = useMemo(() => {
    const { start, end } = periodRange('month', now);
    return totalsInRange(transactions, start, end);
  }, [transactions, now]);
  const balances = useMemo(
    () => accountBalances(accounts, transactions, transfers),
    [accounts, transactions, transfers],
  );

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const active = activeAccounts(accounts);
  const hasBudget = budget != null && budget > 0;
  const share = hasBudget ? spent / budget : 0;
  const left = hasBudget ? budget - spent : null;
  const daysLeft = daysLeftInMonth(now);
  const daysLeftText = t('home.daysLeft', { count: daysLeft, n: f.integer(daysLeft) });
  const recent = transactions.slice(0, RECENT_COUNT);

  return (
    <Screen contentStyle={styles.content}>
      <Header
        title={format.monthTitle(now)}
        action={<IconButton icon="settings" label={t('home.settings')} onPress={() => router.push('/settings')} />}
      />

      <Card size="large" style={styles.summary}>
        <View style={styles.gap4}>
          <Txt variant="label" color="muted">
            {t('home.spentIn', { month: format.monthName(now) })}
          </Txt>
          <AmountText amount={spent} size="hero" style={styles.start} />
        </View>
        {hasBudget ? <ProgressBar value={share} over={share >= WARN_AT} height={10} /> : null}
        <View style={styles.between}>
          <Txt variant="label" color="muted" style={styles.flex}>
            {hasBudget
              ? t('home.budgetLine', { percent: f.percent(Math.round(share * 100)), budget: f.inline(budget) })
              : t('home.noBudget')}
          </Txt>
          <Txt variant="label" color="muted">
            {daysLeftText}
          </Txt>
        </View>
      </Card>

      <View style={styles.pair}>
        <Card style={styles.small}>
          <Txt variant="label" color="muted" numberOfLines={1}>
            {t('home.income')}
          </Txt>
          <AmountText amount={income} size="medium" style={styles.start} />
        </Card>
        {left == null ? (
          <Card style={[styles.small, { backgroundColor: colors.accent, borderColor: colors.accent }]}>
            <Txt variant="label" color="onAccent" numberOfLines={1}>
              {t('home.balance')}
            </Txt>
            <AmountText amount={totalBalance(accounts, balances)} size="medium" color="onAccent" style={styles.start} />
          </Card>
        ) : left < 0 ? (
          <Card style={styles.small}>
            <Txt variant="label" color="warn" numberOfLines={1}>
              {t('home.overBudget')}
            </Txt>
            <AmountText amount={-left} size="medium" color="warn" style={styles.start} />
          </Card>
        ) : (
          <Card style={[styles.small, { backgroundColor: colors.accent, borderColor: colors.accent }]}>
            <Txt variant="label" color="onAccent" numberOfLines={1}>
              {t('home.leftToSpend')}
            </Txt>
            <AmountText amount={left} size="medium" color="onAccent" style={styles.start} />
          </Card>
        )}
      </View>

      {active.length > 0 ? (
        <AccountChips
          accounts={active}
          balances={balances}
          role="button"
          onPress={() => router.push('/accounts')}
        />
      ) : null}

      <View style={styles.section}>
        <View style={styles.between}>
          <Txt variant="heading" accessibilityRole="header" style={styles.flex}>
            {t('home.recent')}
          </Txt>
          {recent.length > 0 ? <PillLink label={t('common.seeAll')} onPress={() => router.navigate('/activity')} /> : null}
        </View>
        {recent.length === 0 ? (
          <Card style={styles.empty}>
            <Txt weight="medium">{t('home.emptyTitle')}</Txt>
            <Txt variant="label" color="muted" align="center">
              {t('home.emptySub')}
            </Txt>
            <Button label={t('home.emptyCta')} onPress={() => router.push('/add')} style={styles.cta} />
          </Card>
        ) : (
          <Card padding={12}>
            {recent.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                category={transaction.categoryId ? categoryById.get(transaction.categoryId) : undefined}
                account={accountById.get(transaction.accountId)}
                when="day"
              />
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  summary: { gap: 14 },
  gap4: { gap: 4 },
  // Amounts are left-to-right text; this keeps them on the leading edge in both directions.
  start: { alignSelf: 'flex-start' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 12 },
  small: { flex: 1, gap: 4, padding: 16 },
  section: { gap: 12, marginTop: 4 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 24 },
  cta: { alignSelf: 'stretch', marginTop: 10 },
});
