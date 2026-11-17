import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { AmountEntry, Keypad } from '@/components/Keypad';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { entryToMinor, minorToEntry, pressKey } from '@/lib/amountEntry';
import { useGoBack } from '@/lib/navigation';
import { useData } from '@/stores/data';

/** Sets or removes the overall monthly budget. */
export default function MonthlyBudget() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const current = useData((s) => s.overallBudget);
  const setOverallBudget = useData((s) => s.setOverallBudget);

  const [entry, setEntry] = useState(() => minorToEntry(current ?? 0));
  const amount = entryToMinor(entry);

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          label={t('common.save')}
          disabled={amount <= 0}
          onPress={() => {
            setOverallBudget(amount);
            goBack();
          }}
        />
      }>
      <Header back title={t('settings.monthlyBudget')} />

      <View style={styles.group}>
        <Txt color="muted" align="center">
          {t('onboarding.budgetBody')}
        </Txt>
        <AmountEntry entry={entry} />
      </View>

      <Keypad deleteLabel={t('add.keyDelete')} onKey={(key) => setEntry(pressKey(entry, key))} />

      {current != null ? (
        <Button
          label={t('settings.removeBudget')}
          variant="danger"
          onPress={() => {
            setOverallBudget(null);
            goBack();
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24 },
  group: { gap: 12, paddingTop: 12 },
});
