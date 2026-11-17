import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Header } from '@/components/Header';
import { Input } from '@/components/Input';
import { Screen } from '@/components/Screen';
import { TransactionRow } from '@/components/TransactionRow';
import { Txt } from '@/components/Txt';
import type { Transaction } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { startOfDay, useDateFormat } from '@/lib/dates';
import { useData } from '@/stores/data';

type Filter = 'all' | 'expense' | 'income';

const FILTERS = [
  { value: 'all', label: 'activity.all' },
  { value: 'expense', label: 'activity.expenses' },
  { value: 'income', label: 'activity.income' },
] as const satisfies readonly { value: Filter; label: string }[];

type DaySection = { day: number; data: Transaction[] };

/** Every transaction, newest first, grouped by day, with search and a type filter. */
export default function Activity() {
  const { t } = useTranslation();
  const format = useDateFormat();
  const categoryName = useCategoryName();
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const result: DaySection[] = [];
    for (const transaction of transactions) {
      if (filter !== 'all' && transaction.type !== filter) continue;
      if (needle) {
        const category = transaction.categoryId ? categoryById.get(transaction.categoryId) : undefined;
        const kind = transaction.type === 'income' && !category ? t('add.income') : categoryName(category);
        if (!`${transaction.note} ${kind}`.toLowerCase().includes(needle)) continue;
      }
      // Transactions arrive newest first, so each day's rows are consecutive.
      const day = startOfDay(transaction.date).getTime();
      const last = result[result.length - 1];
      if (last && last.day === day) last.data.push(transaction);
      else result.push({ day, data: [transaction] });
    }
    return result;
  }, [transactions, filter, query, categoryById, categoryName, t]);

  return (
    <Screen scroll={false} contentStyle={styles.content}>
      <Header title={t('activity.title')} />
      <Input
        icon="search"
        value={query}
        onChangeText={setQuery}
        placeholder={t('activity.search')}
        accessibilityLabel={t('activity.search')}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <View style={styles.filters}>
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={t(option.label)}
            selected={filter === option.value}
            onPress={() => setFilter(option.value)}
          />
        ))}
      </View>
      <SectionList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderSectionHeader={({ section }) => (
          <Txt variant="label" weight="semibold" color="muted" style={styles.day}>
            {format.dayLabel(section.day)}
          </Txt>
        )}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            category={item.categoryId ? categoryById.get(item.categoryId) : undefined}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Txt weight="medium" color="muted">
              {t(transactions.length === 0 ? 'home.empty' : 'activity.empty')}
            </Txt>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  filters: { flexDirection: 'row', gap: 8 },
  list: { flex: 1 },
  listContent: { paddingBottom: 24 },
  day: { paddingTop: 16, paddingBottom: 4 },
  empty: { alignItems: 'center', paddingVertical: 48 },
});
