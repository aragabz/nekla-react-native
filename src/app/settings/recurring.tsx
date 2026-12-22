import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { Header } from '@/components/Header';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import type { Recurring } from '@/db/types';
import { useAccountName, useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { nextOccurrence } from '@/lib/recurring';
import { useData } from '@/stores/data';

/** Lists the transactions that repeat. Tapping one offers to stop it. */
export default function RecurringSettings() {
  const { t } = useTranslation();
  const format = useDateFormat();
  const categoryName = useCategoryName();
  const accountName = useAccountName();
  const recurring = useData((s) => s.recurring);
  const categories = useData((s) => s.categories);
  const accounts = useData((s) => s.accounts);
  const removeRecurring = useData((s) => s.removeRecurring);
  const [stopping, setStopping] = useState<Recurring | null>(null);

  // The one coming up soonest first.
  const rules = recurring
    .map((rule) => ({ rule, next: nextOccurrence(rule) }))
    .sort((a, b) => a.next - b.next);

  const title = (rule: Recurring) => {
    const category = categories.find((c) => c.id === rule.categoryId);
    const kind = rule.type === 'income' && !category ? t('add.income') : categoryName(category);
    return rule.note.trim() || kind;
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
            {rules.map(({ rule, next }) => {
              const category = categories.find((c) => c.id === rule.categoryId);
              const isIncome = rule.type === 'income';
              const account = accounts.find((a) => a.id === rule.accountId);
              return (
                <ListRow
                  key={rule.id}
                  onPress={() => setStopping(rule)}
                  leading={
                    category ? (
                      <CategoryChip color={category.color} icon={category.icon} />
                    ) : (
                      <CategoryChip color={isIncome ? 'income' : 'none'} icon={isIncome ? 'coins' : 'other'} />
                    )
                  }
                  title={title(rule)}
                  subtitle={`${t('recurring.next', {
                    frequency: t(`recurring.${rule.frequency}`),
                    date: format.shortDate(next),
                  })} · ${accountName(account)}`}
                  trailing={<AmountText amount={rule.amount} income={isIncome} sign={isIncome ? 'always' : 'none'} />}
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

      <ConfirmSheet
        visible={stopping != null}
        title={t('recurring.stopTitle')}
        body={stopping ? t('recurring.stopBody', { name: title(stopping) }) : ''}
        onClose={() => setStopping(null)}
        actions={[
          {
            label: t('recurring.stop'),
            variant: 'danger',
            onPress: () => {
              if (stopping) removeRecurring(stopping.id);
            },
          },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32 },
});
