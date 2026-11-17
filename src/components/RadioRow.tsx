import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Txt } from './Txt';

type RadioRowProps = {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
};

/** One choice in a list where exactly one can be selected. Wrap the list in a `radiogroup` view. */
export function RadioRow({ title, subtitle, selected, onPress }: RadioRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.line,
        },
      ]}>
      <View style={styles.text}>
        <Txt weight="semibold" color={selected ? 'onAccent' : 'text'}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="label" color={selected ? 'onAccent' : 'muted'}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.radio, { borderColor: selected ? colors.onAccent : colors.muted }]}>
        {selected ? <View style={[styles.dot, { backgroundColor: colors.onAccent }]} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.button,
    borderWidth: 1.5,
  },
  text: { flex: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
