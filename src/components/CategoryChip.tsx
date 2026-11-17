import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size, withAlpha, type CategoryColorKey } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

type CategoryChipProps = {
  /** A category colour, or 'income' / 'none' for rows that have no category. */
  color: CategoryColorKey | 'income' | 'none';
  icon: IconName;
  /** Fills the chip with the primary colour. */
  selected?: boolean;
};

/**
 * 44x44, radius 14, background = category colour at 16% opacity, icon in the category colour.
 * Selected chips and the income chip are filled with the primary colour and an onAccent icon.
 */
export function CategoryChip({ color, icon, selected = false }: CategoryChipProps) {
  const { colors, category } = useTheme();
  const filled = selected || color === 'income';
  const tint = filled ? colors.onAccent : color === 'none' ? colors.muted : category[color];
  return (
    <View style={[styles.chip, { backgroundColor: filled ? colors.accent : withAlpha(tint, 0.16) }]}>
      <Icon name={icon} color={tint} size={22} />
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    width: size.chip,
    height: size.chip,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
