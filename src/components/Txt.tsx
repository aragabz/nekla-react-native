import { Text, type TextProps, type TextStyle } from 'react-native';

import { useSettings } from '@/stores/settings';
import { headingFont, textFont, type FontWeight } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import type { Palette } from '@/theme/tokens';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';

const sizes: Record<Variant, { fontSize: number; lineHeight: number }> = {
  display: { fontSize: 32, lineHeight: 40 },
  title: { fontSize: 24, lineHeight: 32 },
  heading: { fontSize: 18, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 },
  label: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 18 },
};

const HEADING_VARIANTS: Variant[] = ['display', 'title', 'heading'];

export type TxtProps = TextProps & {
  variant?: Variant;
  weight?: FontWeight;
  color?: keyof Palette;
  align?: TextStyle['textAlign'];
};

/** App text. Picks Inter / Space Grotesk / IBM Plex Sans Arabic from the variant and language. */
export function Txt({ variant = 'body', weight, color = 'text', align, style, ...rest }: TxtProps) {
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const isHeading = HEADING_VARIANTS.includes(variant);
  const fontFamily = isHeading
    ? headingFont(language, weight === 'medium' || weight === 'regular' ? 'medium' : 'bold')
    : textFont(language, weight ?? 'regular');

  return (
    <Text
      {...rest}
      style={[sizes[variant], { fontFamily, color: colors[color], textAlign: align }, style]}
    />
  );
}
