import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { CategoryPicker } from '@/components/CategoryPicker';
import { Header } from '@/components/Header';
import { AmountEntry, Keypad } from '@/components/Keypad';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { ToggleRow } from '@/components/ToggleRow';
import { Txt } from '@/components/Txt';
import { BUDGET_WHOLE_DIGITS, entryToMinor, minorToEntry, pressKey } from '@/lib/amountEntry';
import { useCategoryName } from '@/lib/categories';
import { useFormatter } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';

/**
 * Sets a monthly limit.
 * - `overall=1`: the overall budget ("All spending"); its alerts follow the app-wide switch.
 * - `categoryId`: that category's budget; the category itself can't be changed here.
 * - neither: a new budget for an expense category that has none yet.
 */
export default function BudgetEditor() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const f = useFormatter();
  const categoryName = useCategoryName();
  const params = useLocalSearchParams<{ categoryId?: string; overall?: string }>();
  const isOverall = params.overall === '1';

  const categories = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const overall = useData((s) => s.overallBudget);
  const setBudget = useData((s) => s.setBudget);
  const removeBudget = useData((s) => s.removeBudget);
  const setOverallBudget = useData((s) => s.setOverallBudget);

  const fixedCategory = categories.find((c) => c.id === params.categoryId);
  const existing = fixedCategory ? budgets.find((b) => b.categoryId === fixedCategory.id) : undefined;
  // Budgets limit spending, so only expense categories can have one.
  const available = categories.filter((c) => c.kind === 'expense' && !budgets.some((b) => b.categoryId === c.id));

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [entry, setEntry] = useState(() => minorToEntry((isOverall ? overall : existing?.monthlyLimit) ?? 0));
  const [alertsOn, setAlertsOn] = useState(existing?.alertsOn ?? true);

  const categoryId = fixedCategory?.id ?? pickedId;
  const limit = entryToMinor(entry);
  const nothingToAdd = !isOverall && !fixedCategory && available.length === 0;
  const canSave = limit > 0 && (isOverall || categoryId != null);
  const hasBudget = isOverall ? overall != null : existing != null;

  const save = () => {
    if (!canSave) return;
    if (isOverall) {
      setOverallBudget(limit);
    } else if (categoryId) {
      setBudget({ categoryId, monthlyLimit: limit, alertsOn });
    }
    // A budget that alerts needs notification permission; it is asked for in context, here.
    const alerts = useSettings.getState().budgetAlerts && (isOverall || alertsOn);
    if (alerts && Platform.OS !== 'web') void ensureNotificationPermission().catch(() => false);
    goBack();
  };

  const remove = () => {
    if (isOverall) setOverallBudget(null);
    else if (existing) removeBudget(existing.categoryId);
    goBack();
  };

  const title = isOverall ? t('budgets.editOverall') : fixedCategory ? t('budgets.editCategory') : t('budgets.new');

  return (
    <Screen
      contentStyle={styles.content}
      footer={nothingToAdd ? undefined : <Button label={t('budgets.save')} disabled={!canSave} onPress={save} />}>
      <Header back title={title} />

      {nothingToAdd ? (
        <Card style={styles.notice}>
          <Txt color="muted" align="center">
            {t('budgets.allBudgeted')}
          </Txt>
        </Card>
      ) : (
        <>
          {isOverall ? (
            <Txt color="muted">{t('budgets.overallHint')}</Txt>
          ) : (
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
          )}

          <View style={styles.group}>
            <Txt variant="label" color="muted">
              {t('budgets.limit')}
            </Txt>
            <AmountEntry entry={entry} />
          </View>

          <Keypad
            deleteLabel={t('add.keyDelete')}
            pointLabel={t('add.keyPoint')}
            onKey={(key) => setEntry(pressKey(entry, key, BUDGET_WHOLE_DIGITS))}
          />

          {isOverall ? null : (
            <Card padding={0} style={styles.fixed}>
              <ToggleRow
                icon="bell"
                title={t('budgets.alert', { warn: f.percent(80), full: f.percent(100) })}
                subtitle={t('budgets.alertSub')}
                value={alertsOn}
                onChange={setAlertsOn}
              />
            </Card>
          )}

          {hasBudget ? <Button label={t('budgets.remove')} variant="danger" onPress={remove} /> : null}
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
