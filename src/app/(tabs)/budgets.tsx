import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { PillLink } from '@/components/PillLink';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useCategoryName } from '@/lib/categories';
import { periodRange } from '@/lib/dates';
import { formatAmount } from '@/lib/format';
import { spentByCategory, totalsInRange } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';

/** This month's spending against the overall budget and each category budget. */
export default function Budgets() {
  const { t } = useTranslation();
  const router = useRouter();
  const categoryName = useCategoryName();
  const currency = useSettings((s) => s.currency);
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const overall = useData((s) => s.overallBudget);

  const { spent, byCategory } = useMemo(() => {
    const { start, end } = periodRange('month');
    return {
      spent: totalsInRange(transactions, start, end).spent,
      byCategory: spentByCategory(transactions, start, end),
    };
  }, [transactions]);

  // Shown in category order, so the list does not jump around when a limit changes.
  const rows = categories.flatMap((category) => {
    const budget = budgets.find((b) => b.categoryId === category.id);
    return budget ? [{ category, limit: budget.monthlyLimit, used: byCategory.get(category.id) ?? 0 }] : [];
  });

  const money = (amount: number) => formatAmount(amount, currency);
  const hasOverall = overall != null && overall > 0;
  const overallOver = hasOverall && spent > overall;

  return (
    <Screen contentStyle={styles.content}>
      <Header
        title={t('budgets.title')}
        action={
          <IconButton icon="plus" variant="accent" label={t('budgets.add')} onPress={() => router.push('/budget')} />
        }
      />

      <Card size="large" style={styles.summary}>
        {hasOverall ? (
          <>
            <Txt weight="medium" color={overallOver ? 'warn' : 'text'}>
              {overallOver
                ? t('budgets.summaryOver', { amount: money(spent - overall), total: money(overall) })
                : t('budgets.summary', { left: money(overall - spent), total: money(overall) })}
            </Txt>
            <ProgressBar value={spent / overall} over={overallOver} />
          </>
        ) : (
          <View style={styles.between}>
            <Txt variant="label" color="muted" style={styles.flex}>
              {t('budgets.noOverall')}
            </Txt>
            <PillLink label={t('home.setBudget')} onPress={() => router.push('/settings/budget')} />
          </View>
        )}
      </Card>

      {rows.length === 0 ? (
        <Card style={styles.empty}>
          <Txt weight="medium">{t('budgets.empty')}</Txt>
          <Txt variant="label" color="muted" align="center">
            {t('budgets.emptyHint')}
          </Txt>
        </Card>
      ) : (
        rows.map(({ category, limit, used }) => {
          const over = used > limit;
          const status = over
            ? t('budgets.overBy', { amount: money(used - limit) })
            : used === limit
              ? t('budgets.fullyUsed')
              : t('budgets.left', { amount: money(limit - used) });
          return (
            <Pressable
              key={category.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/budget', params: { categoryId: category.id } })}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Card style={styles.budget}>
                <View style={styles.between}>
                  <CategoryChip color={category.color} icon={category.icon} />
                  <View style={styles.flex}>
                    <Txt weight="medium" numberOfLines={1}>
                      {categoryName(category)}
                    </Txt>
                    <Txt variant="label" color="muted" numberOfLines={1}>
                      {t('budgets.spentOf', { spent: money(used), limit: money(limit) })}
                    </Txt>
                  </View>
                  <Txt variant="label" weight="medium" color={over ? 'warn' : 'muted'}>
                    {status}
                  </Txt>
                </View>
                <ProgressBar value={limit > 0 ? used / limit : 1} over={over} />
              </Card>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  summary: { gap: 12 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32 },
  budget: { gap: 12 },
});
