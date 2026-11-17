import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { CategoryPicker } from '@/components/CategoryPicker';
import { Header } from '@/components/Header';
import { AmountEntry, Keypad } from '@/components/Keypad';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { entryToMinor, minorToEntry, pressKey } from '@/lib/amountEntry';
import { useCategoryName } from '@/lib/categories';
import { useGoBack } from '@/lib/navigation';
import { useData } from '@/stores/data';

/** Sets a category's monthly limit. With a `categoryId` param it edits that category's budget. */
export default function CategoryBudget() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const categoryName = useCategoryName();
  const params = useLocalSearchParams<{ categoryId?: string }>();

  const categories = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const setBudget = useData((s) => s.setBudget);
  const removeBudget = useData((s) => s.removeBudget);

  const fixedCategory = categories.find((c) => c.id === params.categoryId);
  const existing = fixedCategory ? budgets.find((b) => b.categoryId === fixedCategory.id) : undefined;
  // Budgets limit spending, so only expense categories can have one.
  const available = categories.filter(
    (c) => c.kind === 'expense' && !budgets.some((b) => b.categoryId === c.id),
  );

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [entry, setEntry] = useState(() => minorToEntry(existing?.monthlyLimit ?? 0));

  const categoryId = fixedCategory?.id ?? pickedId;
  const limit = entryToMinor(entry);
  const nothingToAdd = !fixedCategory && available.length === 0;

  const save = () => {
    if (!categoryId || limit <= 0) return;
    setBudget(categoryId, limit);
    goBack();
  };

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        nothingToAdd ? undefined : (
          <Button label={t('common.save')} disabled={!categoryId || limit <= 0} onPress={save} />
        )
      }>
      <Header back title={t('budgets.editTitle')} />

      {nothingToAdd ? (
        <Card style={styles.notice}>
          <Txt color="muted" align="center">
            {t('budgets.allBudgeted')}
          </Txt>
        </Card>
      ) : (
        <>
          <View style={styles.group}>
            <Txt variant="label" color="muted">
              {t('budgets.category')}
            </Txt>
            {fixedCategory ? (
              <Card padding={0} style={styles.fixed}>
                <ListRow
                  leading={<CategoryChip color={fixedCategory.color} icon={fixedCategory.icon} />}
                  title={categoryName(fixedCategory)}
                />
              </Card>
            ) : (
              <CategoryPicker categories={available} selectedId={pickedId} onSelect={setPickedId} />
            )}
          </View>

          <View style={styles.group}>
            <Txt variant="label" color="muted">
              {t('budgets.limit')}
            </Txt>
            <AmountEntry entry={entry} />
          </View>

          <Keypad deleteLabel={t('add.keyDelete')} onKey={(key) => setEntry(pressKey(entry, key))} />

          {existing ? (
            <Button
              label={t('budgets.remove')}
              variant="danger"
              onPress={() => {
                removeBudget(existing.categoryId);
                goBack();
              }}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  group: { gap: 8 },
  fixed: { paddingHorizontal: 14 },
  notice: { paddingVertical: 32 },
});
