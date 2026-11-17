import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { RadioRow } from '@/components/RadioRow';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import { changeLanguage } from '@/i18n';
import { formatNumber, toMinor } from '@/lib/format';
import { useData } from '@/stores/data';
import { CURRENCIES, useSettings, type Currency, type Language } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

const TOTAL_STEPS = 3;
const BUDGET_STEP = 100;
const BUDGET_PRESETS = [1000, 2000, 3000, 5000];
const DEFAULT_BUDGET = 2000;
const MAX_BUDGET = 9_999_900;

export default function Onboarding() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const setCurrency = useSettings((s) => s.setCurrency);
  const completeOnboarding = useSettings((s) => s.completeOnboarding);
  const setOverallBudget = useData((s) => s.setOverallBudget);

  const [step, setStep] = useState(1);
  // Nothing is preselected: the user must make a choice.
  const [currency, setLocalCurrency] = useState<Currency | null>(null);
  const [budget, setBudget] = useState(DEFAULT_BUDGET);

  const finish = (withBudget: boolean) => {
    if (withBudget) setOverallBudget(toMinor(budget));
    completeOnboarding();
  };

  const footer =
    step === 1 ? (
      <Button label={t('onboarding.getStarted')} onPress={() => setStep(2)} />
    ) : step === 2 ? (
      <Button
        label={t('common.continue')}
        disabled={currency == null}
        onPress={() => {
          if (currency == null) return;
          setCurrency(currency);
          setStep(3);
        }}
      />
    ) : (
      <View style={styles.footer}>
        <Button label={t('onboarding.finish')} disabled={budget <= 0} onPress={() => finish(true)} />
        <Button label={t('onboarding.skip')} variant="link" onPress={() => finish(false)} />
      </View>
    );

  return (
    <Screen footer={footer} contentStyle={styles.content}>
      <View style={styles.top}>
        <View style={styles.backSlot}>
          {step > 1 ? (
            <IconButton icon="back" label={t('common.back')} onPress={() => setStep(step - 1)} />
          ) : null}
        </View>
        <View
          style={styles.progress}
          accessibilityRole="progressbar"
          accessibilityLabel={t('onboarding.step', { current: step, total: TOTAL_STEPS })}
          accessibilityValue={{ min: 1, max: TOTAL_STEPS, now: step }}>
          {Array.from({ length: TOTAL_STEPS }, (_, index) => (
            <View
              key={index}
              style={[
                styles.progressSegment,
                { backgroundColor: index < step ? colors.accent : colors.surface2 },
              ]}
            />
          ))}
        </View>
        <View style={styles.backSlot} />
      </View>

      {step === 1 ? (
        <View style={styles.step}>
          <SegmentedControl<Language>
            value={language}
            onChange={(next) => void changeLanguage(next)}
            options={[
              { value: 'en', label: t('languages.en') },
              { value: 'ar', label: t('languages.ar') },
            ]}
          />
          <View style={styles.hero}>
            <View style={[styles.heroMark, { backgroundColor: colors.accent }]}>
              <Icon name="budgets" color={colors.onAccent} size={36} />
            </View>
          </View>
          <Txt variant="display">{t('onboarding.welcomeTitle')}</Txt>
          <Txt color="muted">{t('onboarding.welcomeBody')}</Txt>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.step}>
          <Txt variant="title">{t('onboarding.currencyTitle')}</Txt>
          <Txt color="muted">{t('onboarding.currencyBody')}</Txt>
          <View style={styles.list} accessibilityRole="radiogroup">
            {CURRENCIES.map((code) => (
              <RadioRow
                key={code}
                title={code}
                subtitle={t(`currencies.${code}`)}
                selected={currency === code}
                onPress={() => setLocalCurrency(code)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.step}>
          <Txt variant="title">{t('onboarding.budgetTitle')}</Txt>
          <Txt color="muted">{t('onboarding.budgetBody')}</Txt>
          <View style={styles.stepper}>
            <IconButton
              icon="minus"
              label={t('onboarding.decrease')}
              disabled={budget <= 0}
              onPress={() => setBudget(Math.max(0, budget - BUDGET_STEP))}
            />
            <AmountText amount={toMinor(budget)} size="hero" style={styles.stepperAmount} />
            <IconButton
              icon="plus"
              label={t('onboarding.increase')}
              disabled={budget >= MAX_BUDGET}
              onPress={() => setBudget(Math.min(MAX_BUDGET, budget + BUDGET_STEP))}
            />
          </View>
          <View style={styles.presets}>
            {BUDGET_PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={formatNumber(toMinor(preset))}
                selected={budget === preset}
                onPress={() => setBudget(preset)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 28, flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backSlot: { width: 44, height: 44 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  progressSegment: { flex: 1, height: 6, borderRadius: radius.pill },
  step: { gap: 14 },
  hero: { alignItems: 'flex-start', paddingVertical: 28 },
  heroMark: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 10, marginTop: 8 },
  stepper: {
    // The amount and its steppers stay left-to-right in both languages.
    direction: 'ltr',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 24,
  },
  stepperAmount: { flex: 1, textAlign: 'center' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 12 },
  footer: { gap: 4 },
});
