import { I18nManager, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useSettings } from '@/stores/settings';
import { textFont } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

type InputProps = TextInputProps & {
  /** Leading icon, e.g. 'search'. */
  icon?: IconName;
};

/** Single-line text field: 48 high, radius 14. */
export function Input({ icon, style, ...rest }: InputProps) {
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  return (
    <View style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {icon ? <Icon name={icon} color={colors.muted} size={20} /> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.text}
        {...rest}
        style={[
          styles.input,
          {
            color: colors.text,
            fontFamily: textFont(language),
            textAlign: I18nManager.isRTL ? 'right' : 'left',
          },
          style,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: size.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.input,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, height: '100%', fontSize: 16, padding: 0 },
});
