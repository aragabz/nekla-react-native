import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  /** Required: icon buttons have no visible text. */
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** 'accent' is the filled style used for add buttons. */
  variant?: 'surface' | 'accent' | 'plain';
  tint?: string;
};

/** 44x44 icon button. */
export function IconButton({ icon, label, onPress, disabled = false, variant = 'surface', tint }: IconButtonProps) {
  const { colors } = useTheme();
  const background =
    variant === 'accent' ? colors.accent : variant === 'surface' ? colors.surface : 'transparent';
  const color = tint ?? (variant === 'accent' ? colors.onAccent : colors.text);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: variant === 'surface' ? colors.line : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}>
      <Icon name={icon} color={color} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
