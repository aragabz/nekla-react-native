import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Txt } from './Txt';

type Variant = 'primary' | 'secondary' | 'link' | 'danger';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** 54 high, radius 18. `primary` is the only variant that uses the accent fill. */
export function Button({ label, onPress, variant = 'primary', disabled = false, style }: ButtonProps) {
  const { colors } = useTheme();

  const background =
    variant === 'primary' ? colors.accent : variant === 'secondary' ? colors.surface2 : 'transparent';
  const textColor =
    variant === 'primary'
      ? 'onAccent'
      : variant === 'secondary'
        ? 'text'
        : variant === 'danger'
          ? 'warn'
          : 'text';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}>
      <Txt variant="body" weight="semibold" color={textColor} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: size.button,
    borderRadius: radius.button,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
