import { Text, type StyleProp, type TextStyle } from 'react-native';

import { formatAmount, type FormatOptions } from '@/lib/format';
import { useSettings } from '@/stores/settings';
import { numberFont } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import type { Palette } from '@/theme/tokens';

type Size = 'hero' | 'large' | 'medium' | 'small';

const sizes: Record<Size, { fontSize: number; lineHeight: number }> = {
  hero: { fontSize: 48, lineHeight: 56 },
  large: { fontSize: 32, lineHeight: 40 },
  medium: { fontSize: 20, lineHeight: 28 },
  small: { fontSize: 16, lineHeight: 24 },
};

type AmountTextProps = {
  /** Amount in minor units (cents). */
  amount: number;
  /** Income is shown with a "+" in positiveText. */
  income?: boolean;
  size?: Size;
  color?: keyof Palette;
  decimals?: FormatOptions['decimals'];
  style?: StyleProp<TextStyle>;
};

/**
 * Currency amount in Space Grotesk with tabular numerals.
 * Always Western digits and left-to-right, in both languages.
 */
export function AmountText({
  amount,
  income = false,
  size = 'small',
  color,
  decimals,
  style,
}: AmountTextProps) {
  const { colors } = useTheme();
  const currency = useSettings((s) => s.currency);
  const text = formatAmount(amount, currency, { decimals, sign: income ? '+' : '' });

  return (
    <Text
      numberOfLines={1}
      style={[
        sizes[size],
        {
          fontFamily: numberFont(size === 'small' ? 'medium' : 'bold'),
          fontVariant: ['tabular-nums'],
          writingDirection: 'ltr',
          color: colors[color ?? (income ? 'positiveText' : 'text')],
        },
        style,
      ]}>
      {text}
    </Text>
  );
}
