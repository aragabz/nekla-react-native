import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { Txt } from './Txt';

type ListRowProps = {
  title: string;
  subtitle?: string;
  /** Usually a CategoryChip or an icon. */
  leading?: ReactNode;
  /** Usually an AmountText, a value label or a switch. */
  trailing?: ReactNode;
  /** Shows a chevron that mirrors in right-to-left layouts. */
  chevron?: boolean;
  onPress?: () => void;
};

export function ListRow({ title, subtitle, leading, trailing, chevron = false, onPress }: ListRowProps) {
  const { colors } = useTheme();

  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <Txt variant="body" weight="medium" numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="label" color="muted" numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron" color={colors.muted} size={20} /> : null}
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  text: { flex: 1, gap: 2 },
});
