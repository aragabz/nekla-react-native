import { StyleSheet, TextInput, View } from 'react-native';

import { sanitizeEntry } from '@/lib/amountEntry';
import { useFormatter } from '@/lib/format';
import { numberFont } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Txt } from './Txt';

type MoneyFieldProps = {
  /** An amount entry string, see lib/amountEntry. */
  value: string;
  onChange: (entry: string) => void;
  accessibilityLabel: string;
  /** Accepts a leading minus (an overdrawn account balance). */
  allowNegative?: boolean;
  testID?: string;
};

/**
 * A typed amount: the currency label first, always left to right. Whatever the keyboard sends goes through
 * `sanitizeEntry`, so Arabic-Indic digits and `٫` work and the keypad's limits apply.
 */
export function MoneyField({ value, onChange, accessibilityLabel, allowNegative = false, testID }: MoneyFieldProps) {
  const { colors } = useTheme();
  const f = useFormatter();
  return (
    <View style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Txt weight="semibold" color="muted">
        {f.label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={(text) => onChange(sanitizeEntry(text, { allowNegative }))}
        placeholder="0"
        placeholderTextColor={colors.muted}
        keyboardType={allowNegative ? 'numbers-and-punctuation' : 'decimal-pad'}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={[styles.input, { color: colors.text, fontFamily: numberFont('medium') }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: size.input,
    direction: 'ltr',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: radius.input,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, height: '100%', fontSize: 18, padding: 0, textAlign: 'left', writingDirection: 'ltr' },
});
