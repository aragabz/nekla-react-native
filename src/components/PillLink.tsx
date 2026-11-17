import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Txt } from './Txt';

type PillLinkProps = {
  label: string;
  onPress: () => void;
};

/** Small link such as "See all": a primary pill, 30 high, radius 15, with onAccent text. */
export function PillLink({ label, onPress }: PillLinkProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={12}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 }]}>
      <Txt variant="label" weight="semibold" color="onAccent" numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
