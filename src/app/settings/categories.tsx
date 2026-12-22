import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import type { TransactionType } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

/** Expense and income categories in a two-column grid. Tapping one edits it. */
export default function Categories() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const categoryName = useCategoryName();
  const categories = useData((s) => s.categories);
  const [kind, setKind] = useState<TransactionType>('expense');
  const shown = categories.filter((c) => c.kind === kind);

  return (
    <Screen contentStyle={styles.content}>
      <Header
        back
        title={t('categoriesScreen.title')}
        action={
          <IconButton
            icon="plus"
            variant="accent"
            label={t('categoriesScreen.add')}
            onPress={() => router.push({ pathname: '/settings/category', params: { kind } })}
          />
        }
      />
      <SegmentedControl<TransactionType>
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: t('categoriesScreen.expenses') },
          { value: 'income', label: t('categoriesScreen.income') },
        ]}
      />
      <Txt variant="label" color="muted">
        {t('categoriesScreen.hint')}
      </Txt>
      <View style={styles.grid}>
        {shown.map((category) => (
          <Pressable
            key={category.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/settings/category', params: { id: category.id } })}
            style={({ pressed }) => [
              styles.cell,
              { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.7 : 1 },
            ]}>
            <CategoryChip color={category.color} icon={category.icon} />
            <Txt weight="medium" numberOfLines={2} style={styles.name}>
              {categoryName(category)}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  name: { flex: 1 },
});
