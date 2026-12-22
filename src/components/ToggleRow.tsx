import { Platform, Switch } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { ListRow } from './ListRow';

type ToggleRowProps = {
  icon?: IconName;
  title: string;
  subtitle?: string;
  value: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
};

/** A setting that is on or off. */
export function ToggleRow({ icon, title, subtitle, value, disabled = false, onChange }: ToggleRowProps) {
  const { colors } = useTheme();
  return (
    <ListRow
      leading={icon ? <Icon name={icon} color={colors.muted} size={22} /> : undefined}
      title={title}
      subtitle={subtitle}
      trailing={
        <Switch
          accessibilityLabel={title}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.surface2 }}
          // iOS draws its own thumb and applies a custom colour unreliably, so only Android gets one.
          thumbColor={Platform.OS === 'android' ? (value ? colors.onAccent : colors.muted) : undefined}
          ios_backgroundColor={colors.surface2}
        />
      }
    />
  );
}
