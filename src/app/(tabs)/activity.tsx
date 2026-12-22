import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { RadioRow } from '@/components/RadioRow';
import { Screen } from '@/components/Screen';
import { TransactionRow } from '@/components/TransactionRow';
import { Txt } from '@/components/Txt';
import type { Transaction } from '@/db/types';
import { useAccountName, useCategoryName } from '@/lib/categories';
import { monthRange, startOfDay, useDateFormat } from '@/lib/dates';
import { searchMatches } from '@/lib/search';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Filter = 'all' | 'expense' | 'income';

const FILTERS = [
  { value: 'all', label: 'activity.all' },
  { value: 'expense', label: 'activity.expenses' },
  { value: 'income', label: 'activity.income' },
] as const satisfies readonly { value: Filter; label: string }[];

/** Months offered in the picker, newest first. Future months are not offered. */
const MONTHS_BACK = 24;

type DaySection = { day: number; net: number; data: Transaction[] };

/** A dropdown-style chip: label and a down chevron. */
function PickerChip({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.picker,
        { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.8 : 1 },
      ]}>
      <Txt variant="label" weight="semibold" numberOfLines={1} style={styles.shrink}>
        {label}
      </Txt>
      <Icon name="chevronDown" color={colors.muted} size={18} />
    </Pressable>
  );
}

/**
 * One month of transactions at a time, newest first, grouped by day with each day's net total.
 * Search ignores case, accents and Arabic spelling variants, and matches the note and the translated
 * category and account names.
 */
export default function Activity() {
  const { t } = useTranslation();
  const format = useDateFormat();
  const categoryName = useCategoryName();
  const accountName = useAccountName();
  const transactions = useData((s) => s.transactions);
  const categories = useData((s) => s.categories);
  const accounts = useData((s) => s.accounts);

  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [monthSheet, setMonthSheet] = useState(false);
  const [categorySheet, setCategorySheet] = useState(false);

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const { start: rangeStart, end: rangeEnd } = monthRange(month.year, month.month);
  const range = { start: rangeStart, end: rangeEnd };
  const monthLabel = format.monthTitle(range.start);

  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: MONTHS_BACK }, (_, index) => {
      const d = new Date(now.getFullYear(), now.getMonth() - index, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }, []);

  const inMonth = useMemo(
    () => transactions.filter((tx) => tx.date >= rangeStart && tx.date < rangeEnd),
    [transactions, rangeStart, rangeEnd],
  );

  const sections = useMemo(() => {
    const result: DaySection[] = [];
    for (const transaction of inMonth) {
      if (filter !== 'all' && transaction.type !== filter) continue;
      if (categoryId && transaction.categoryId !== categoryId) continue;
      if (query.trim()) {
        const category = transaction.categoryId ? categoryById.get(transaction.categoryId) : undefined;
        const kind = transaction.type === 'income' && !category ? t('add.income') : categoryName(category);
        if (!searchMatches(query, transaction.note, kind, accountName(accountById.get(transaction.accountId)))) {
          continue;
        }
      }
      // Transactions arrive newest first, so each day's rows are consecutive.
      const day = startOfDay(transaction.date).getTime();
      const signed = transaction.type === 'income' ? transaction.amount : -transaction.amount;
      const last = result[result.length - 1];
      if (last && last.day === day) {
        last.data.push(transaction);
        last.net += signed;
      } else {
        result.push({ day, net: signed, data: [transaction] });
      }
    }
    return result;
  }, [inMonth, filter, categoryId, query, categoryById, accountById, categoryName, accountName, t]);

  const filtered = query.trim() !== '' || filter !== 'all' || categoryId != null;
  const pickable = categories.filter((c) => filter === 'all' || c.kind === filter);
  const selectedCategory = categoryId ? categoryById.get(categoryId) : undefined;

  const clearFilters = () => {
    setQuery('');
    setFilter('all');
    setCategoryId(null);
  };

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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        style={styles.filterRow}>
        <PickerChip
          label={monthLabel}
          accessibilityLabel={t('activity.changeMonth', { month: monthLabel })}
          onPress={() => setMonthSheet(true)}
        />
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={t(option.label)}
            selected={filter === option.value}
            onPress={() => {
              setFilter(option.value);
              // A category belongs to one type, so changing the type clears it.
              setCategoryId(null);
            }}
          />
        ))}
        <PickerChip
          label={selectedCategory ? categoryName(selectedCategory) : t('activity.allCategories')}
          accessibilityLabel={selectedCategory ? categoryName(selectedCategory) : t('activity.allCategories')}
          onPress={() => setCategorySheet(true)}
        />
      </ScrollView>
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
          <View style={styles.day}>
            <Txt variant="label" weight="semibold" color="muted" style={styles.flex}>
              {format.dayLabel(section.day)}
            </Txt>
            <AmountText amount={section.net} sign="always" color="muted" style={styles.dayTotal} />
          </View>
        )}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            category={item.categoryId ? categoryById.get(item.categoryId) : undefined}
            account={accountById.get(item.accountId)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Txt weight="medium" align="center">
              {t(filtered ? 'activity.noneTitle' : 'activity.emptyMonthTitle')}
            </Txt>
            <Txt variant="label" color="muted" align="center">
              {t(filtered ? 'activity.noneSub' : 'activity.emptyMonthSub')}
            </Txt>
            {filtered ? (
              <Button label={t('activity.clearFilters')} variant="secondary" onPress={clearFilters} style={styles.clear} />
            ) : null}
          </View>
        }
      />

      <BottomSheet visible={monthSheet} onClose={() => setMonthSheet(false)}>
        <Txt variant="heading">{t('activity.month')}</Txt>
        <ScrollView style={styles.sheetList} contentContainerStyle={styles.choices} accessibilityRole="radiogroup">
          {months.map((option) => (
            <RadioRow
              key={`${option.year}-${option.month}`}
              title={format.monthTitle(new Date(option.year, option.month, 1))}
              selected={option.year === month.year && option.month === month.month}
              onPress={() => {
                setMonth(option);
                setMonthSheet(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>

      <BottomSheet visible={categorySheet} onClose={() => setCategorySheet(false)}>
        <ScrollView style={styles.sheetList} contentContainerStyle={styles.choices} accessibilityRole="radiogroup">
          <RadioRow
            title={t('activity.allCategories')}
            selected={categoryId == null}
            onPress={() => {
              setCategoryId(null);
              setCategorySheet(false);
            }}
          />
          {pickable.map((category) => (
            <RadioRow
              key={category.id}
              title={categoryName(category)}
              selected={category.id === categoryId}
              onPress={() => {
                setCategoryId(category.id);
                setCategorySheet(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  filterRow: { flexGrow: 0 },
  filters: { gap: 8, alignItems: 'center' },
  picker: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    maxWidth: 220,
  },
  shrink: { flexShrink: 1 },
  list: { flex: 1 },
  listContent: { paddingBottom: 24 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 16, paddingBottom: 4 },
  dayTotal: { fontSize: 14 },
  flex: { flex: 1 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 48 },
  clear: { marginTop: 12, alignSelf: 'stretch' },
  sheetList: { maxHeight: 420 },
  choices: { gap: 10, paddingBottom: 8 },
});
