import { Text, type StyleProp, type TextStyle } from 'react-native';

import { useFormatter, type SignDisplay } from '@/lib/format';
import { numberFont, textFont } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import type { Palette } from '@/theme/tokens';

type Size = 'hero' | 'large' | 'medium' | 'small';

const sizes: Record<Size, { fontSize: number; lineHeight: number }> = {
  hero: { fontSize: 44, lineHeight: 54 },
  large: { fontSize: 32, lineHeight: 40 },
  medium: { fontSize: 20, lineHeight: 28 },
  small: { fontSize: 16, lineHeight: 24 },
};

type AmountTextProps = {
  /** Amount in minor units (cents). Negative amounts show a minus. */
  amount: number;
  /** Income is shown with a "+" in positiveText. */
  income?: boolean;
  /** "always" shows + or −; the default shows − for negative amounts only. */
  sign?: SignDisplay;
  size?: Size;
  color?: keyof Palette;
  style?: StyleProp<TextStyle>;
};

/**
 * Currency amount in Space Grotesk with tabular numerals, always laid out left to right.
 * Arabic-Indic digits switch to IBM Plex Sans Arabic, which has those glyphs.
 */
export function AmountText({ amount, income = false, sign, size = 'small', color, style }: AmountTextProps) {
  const { colors } = useTheme();
  const f = useFormatter();
  const weight = size === 'small' ? 'medium' : 'bold';
  return (
    <Text
      numberOfLines={1}
      style={[
        sizes[size],
        {
          fontFamily: f.usesArabicDigits ? textFont('ar', weight === 'bold' ? 'bold' : 'medium') : numberFont(weight),
          fontVariant: ['tabular-nums'],
          writingDirection: 'ltr',
          // Space Grotesk's tight spacing clips Arabic-Indic digits.
          letterSpacing: f.usesArabicDigits || size === 'small' ? 0 : -0.5,
          color: colors[color ?? (income ? 'positiveText' : 'text')],
        },
        style,
      ]}>
      {f.money(income ? Math.abs(amount) : amount, sign ?? (income ? 'always' : 'negative'))}
    </Text>
  );
}
