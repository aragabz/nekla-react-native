import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Header } from '@/components/Header';
import { RadioRow } from '@/components/RadioRow';
import { Screen } from '@/components/Screen';
import { useGoBack } from '@/lib/navigation';
import { CURRENCIES, useSettings } from '@/stores/settings';

/** Chooses the currency every amount is shown in. Amounts are not converted. */
export default function CurrencySetting() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const currency = useSettings((s) => s.currency);
  const setCurrency = useSettings((s) => s.setCurrency);

  return (
    <Screen contentStyle={styles.content}>
      <Header back title={t('settings.currency')} />
      <View style={styles.list} accessibilityRole="radiogroup">
        {CURRENCIES.map((code) => (
          <RadioRow
            key={code}
            title={code}
            subtitle={t(`currencies.${code}`)}
            selected={currency === code}
            onPress={() => {
              setCurrency(code);
              goBack();
            }}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  list: { gap: 10 },
});
