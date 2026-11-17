import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Txt } from './Txt';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
};

/** Filter / preset chip. The selected chip uses the accent fill with onAccent text. */
export function Chip({ label, selected = false, onPress }: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.line,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Txt variant="label" weight="semibold" color={selected ? 'onAccent' : 'text'}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    minWidth: size.touch,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
