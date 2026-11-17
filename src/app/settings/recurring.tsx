import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import type { Recurring } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { nextOccurrence } from '@/lib/recurring';
import { useData } from '@/stores/data';

/** Lists the transactions that repeat. Tapping one offers to stop it. */
export default function RecurringSettings() {
  const { t } = useTranslation();
  const format = useDateFormat();
  const categoryName = useCategoryName();
  const rules = useData((s) => s.recurring);
  const categories = useData((s) => s.categories);
  const removeRecurring = useData((s) => s.removeRecurring);

  const confirmStop = (rule: Recurring) => {
    Alert.alert(t('recurring.stopTitle'), t('recurring.stopBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('recurring.stop'), style: 'destructive', onPress: () => removeRecurring(rule.id) },
    ]);
  };

  return (
    <Screen contentStyle={styles.content}>
      <Header back title={t('recurring.title')} />
      {rules.length === 0 ? (
        <Card style={styles.empty}>
          <Txt weight="medium">{t('recurring.empty')}</Txt>
          <Txt variant="label" color="muted" align="center">
            {t('recurring.emptyHint')}
          </Txt>
        </Card>
      ) : (
        <>
          <Card padding={0} style={styles.card}>
            {rules.map((rule) => {
              const category = categories.find((c) => c.id === rule.categoryId);
              const isIncome = rule.type === 'income';
              const kind = isIncome && !category ? t('add.income') : categoryName(category);
              return (
                <ListRow
                  key={rule.id}
                  onPress={() => confirmStop(rule)}
                  leading={
                    category ? (
                      <CategoryChip color={category.color} icon={category.icon} />
                    ) : (
                      <CategoryChip color={isIncome ? 'income' : 'none'} icon={isIncome ? 'coins' : 'tag'} />
                    )
                  }
                  title={rule.note.trim() || kind}
                  subtitle={t('recurring.next', {
                    frequency: t(`recurring.${rule.frequency}`),
                    date: format.shortDate(nextOccurrence(rule)),
                  })}
                  trailing={<AmountText amount={rule.amount} income={isIncome} decimals="always" />}
                />
              );
            })}
          </Card>
          <View>
            <Txt variant="label" color="muted" align="center">
              {t('recurring.hint')}
            </Txt>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32 },
});
