import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import type { Category } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { periodRange, useDateFormat } from '@/lib/dates';
import { useFormatter } from '@/lib/format';
import { spentByCategory, totalsInRange } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type CardProps = {
  title: string;
  leading: ReactNode;
  spent: number;
  limit: number;
  onPress: () => void;
};

function BudgetCard({ title, leading, spent, limit, onPress }: CardProps) {
  const { t } = useTranslation();
  const f = useFormatter();
  const over = spent > limit;
  const status = over
    ? t('budgets.over', { amount: f.inline(spent - limit) })
    : spent === limit
      ? t('budgets.full')
      : t('budgets.left', { amount: f.inline(limit - spent) });
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card style={styles.budget}>
        <View style={styles.between}>
          {leading}
          <View style={styles.flex}>
            <Txt weight="medium" numberOfLines={1}>
              {title}
            </Txt>
            <Txt variant="label" color="muted" numberOfLines={1}>
              {t('budgets.of', { spent: f.inline(spent), limit: f.inline(limit) })}
            </Txt>
          </View>
          <Txt variant="label" weight="medium" color={over ? 'warn' : 'muted'} style={styles.status}>
            {status}
          </Txt>
        </View>
        <ProgressBar value={limit > 0 ? spent / limit : 1} over={over} />
      </Card>
    </Pressable>
  );
}

/** This month's spending against the overall budget and each category budget, most spent first. */
export default function Budgets() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const format = useDateFormat();
  const f = useFormatter();
  const categoryName = useCategoryName();
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const overall = useData((s) => s.overallBudget);

  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));

  const { spent, byCategory } = useMemo(() => {
    const { start, end } = periodRange('month', now);
    return {
      spent: totalsInRange(transactions, start, end).spent,
      byCategory: spentByCategory(transactions, start, end),
    };
  }, [transactions, now]);

  const rows = budgets
    .flatMap((budget) => {
      const category = categories.find((c) => c.id === budget.categoryId);
      return category ? [{ category, limit: budget.monthlyLimit, used: byCategory.get(category.id) ?? 0 }] : [];
    })
    .sort((a, b) => b.used - a.used || a.category.sortOrder - b.category.sortOrder);
  const canAdd = categories.some((c) => c.kind === 'expense' && !budgets.some((b) => b.categoryId === c.id));

  const month = format.monthName(now);
  const subtitle =
    overall == null
      ? t('budgets.subNone', { month })
      : spent > overall
        ? t('budgets.subOver', { over: f.inline(spent - overall), total: f.inline(overall), month })
        : t('budgets.subLeft', { left: f.inline(overall - spent), total: f.inline(overall), month });

  const openCategory = (category: Category) =>
    router.push({ pathname: '/budget', params: { categoryId: category.id } });

  return (
    <Screen contentStyle={styles.content}>
      <Header
        title={t('budgets.title')}
        action={
          canAdd ? (
            <IconButton icon="plus" variant="accent" label={t('budgets.add')} onPress={() => router.push('/budget')} />
          ) : null
        }
      />
      <Txt color={overall != null && spent > overall ? 'warn' : 'muted'} style={styles.subtitle}>
        {subtitle}
      </Txt>

      {overall != null ? (
        <BudgetCard
          title={t('budgets.overall')}
          leading={<CategoryChip color="income" icon="budgets" />}
          spent={spent}
          limit={overall}
          onPress={() => router.push({ pathname: '/budget', params: { overall: '1' } })}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/budget', params: { overall: '1' } })}
          style={({ pressed }) => [styles.dashed, { borderColor: colors.line, opacity: pressed ? 0.7 : 1 }]}>
          <Icon name="plus" color={colors.text} />
          <View style={styles.flex}>
            <Txt weight="semibold">{t('budgets.overallNoneTitle')}</Txt>
            <Txt variant="label" color="muted">
              {t('budgets.overallNoneBody')}
            </Txt>
          </View>
        </Pressable>
      )}

      {rows.length === 0 ? (
        <Card style={styles.empty}>
          <Txt weight="medium">{t('budgets.emptyTitle')}</Txt>
          <Txt variant="label" color="muted" align="center">
            {t('budgets.emptyBody')}
          </Txt>
        </Card>
      ) : (
        rows.map(({ category, limit, used }) => (
          <BudgetCard
            key={category.id}
            title={categoryName(category)}
            leading={<CategoryChip color={category.color} icon={category.icon} />}
            spent={used}
            limit={limit}
            onPress={() => openCategory(category)}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  subtitle: { marginTop: -4, marginBottom: 4 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  status: { maxWidth: '40%' },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32 },
  budget: { gap: 12 },
  dashed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
});
