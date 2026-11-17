import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { size } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

export type TabBarItem = {
  key: string;
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
};

type TabBarProps = {
  /** Exactly four tabs; the round add button sits between the second and third. */
  items: TabBarItem[];
  addLabel: string;
  onAdd: () => void;
};

const ADD_SIZE = 56;

export function TabBar({ items, addLabel, onAdd }: TabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const half = Math.ceil(items.length / 2);

  const renderTab = (item: TabBarItem) => (
    <Pressable
      key={item.key}
      accessibilityRole="tab"
      accessibilityState={{ selected: item.active }}
      accessibilityLabel={item.label}
      onPress={item.onPress}
      style={styles.tab}>
      <View style={[styles.iconPill, item.active && { backgroundColor: colors.accent }]}>
        <Icon name={item.icon} color={item.active ? colors.onAccent : colors.muted} />
      </View>
      <Txt
        variant="caption"
        weight={item.active ? 'semibold' : 'medium'}
        color={item.active ? 'text' : 'muted'}
        numberOfLines={1}>
        {item.label}
      </Txt>
    </Pressable>
  );

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}>
      {items.slice(0, half).map(renderTab)}
      <View style={styles.addSlot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={onAdd}
          style={({ pressed }) => [
            styles.add,
            { backgroundColor: colors.accent, borderColor: colors.surface, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Icon name="plus" color={colors.onAccent} size={26} />
        </Pressable>
      </View>
      {items.slice(half).map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    minHeight: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  // Same box for every tab so the active pill does not shift the layout.
  iconPill: { width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  addSlot: { width: ADD_SIZE + 16, alignItems: 'center' },
  add: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    borderRadius: ADD_SIZE / 2,
    marginTop: -24,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
