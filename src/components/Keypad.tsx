import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { KeypadKey } from '@/lib/amountEntry';
import { useFormatter } from '@/lib/format';
import { numberFont, textFont } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Icon } from './Icon';

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'delete'],
];

type KeypadProps = {
  onKey: (key: KeypadKey) => void;
  /** Accessibility label for the backspace key. */
  deleteLabel: string;
  /** Accessibility label for the decimal point key. */
  pointLabel?: string;
};

/** Number pad for amounts. Always left-to-right with Western digits, in both languages. */
export function Keypad({ onKey, deleteLabel, pointLabel }: KeypadProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.pad}>
      {ROWS.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === 'delete' ? deleteLabel : key === '.' ? (pointLabel ?? key) : key}
              onPress={() => onKey(key)}
              style={({ pressed }) => [
                styles.key,
                { backgroundColor: pressed ? colors.surface2 : colors.surface, borderColor: colors.line },
              ]}>
              {key === 'delete' ? (
                <Icon name="backspace" color={colors.text} />
              ) : (
                <Text style={[styles.digit, { color: colors.text, fontFamily: numberFont('medium') }]}>{key}</Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

type AmountEntryProps = {
  /** The string being typed, see lib/amountEntry. */
  entry: string;
};

/** The amount being typed, shown large. Muted while it is still empty. */
export function AmountEntry({ entry }: AmountEntryProps) {
  const { colors } = useTheme();
  const f = useFormatter();
  const empty = entry === '' || entry === '-';
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      accessibilityLiveRegion="polite"
      style={[
        styles.entry,
        {
          color: empty ? colors.muted : colors.text,
          fontFamily: f.usesArabicDigits ? textFont('ar', 'bold') : numberFont('bold'),
        },
      ]}>
      {/* The currency label comes first in both languages, as Nekla draws large amounts. */}
      {`${f.label}\u00a0${entry.startsWith('-') ? '\u2212' : ''}${f.entry(entry.replace('-', ''))}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  pad: { direction: 'ltr', gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: {
    flex: 1,
    height: 52,
    borderRadius: radius.input,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: { fontSize: 22, lineHeight: 28, fontVariant: ['tabular-nums'] },
  entry: {
    fontSize: 48,
    lineHeight: 56,
    textAlign: 'center',
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  },
});
