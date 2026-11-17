import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type CardProps = ViewProps & {
  /** 'large' uses radius 24 for hero cards; the default is 20. */
  size?: 'default' | 'large';
  padding?: number;
};

export function Card({ size = 'default', padding = 18, style, ...rest }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.base,
        {
          backgroundColor: colors.surface,
          borderColor: colors.line,
          borderRadius: size === 'large' ? radius.cardLarge : radius.card,
          padding,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: StyleSheet.hairlineWidth },
});
