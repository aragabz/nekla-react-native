import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { size } from '@/theme/tokens';

type ScreenProps = {
  children: ReactNode;
  /** Scrolls the content. Turn off for screens with their own list or fixed layout. */
  scroll?: boolean;
  /** Pinned below the content, e.g. a primary button. */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Screen frame: 20 side padding and 56 top (or more when the device's safe area needs it). */
export function Screen({ children, scroll = true, footer, contentStyle }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // The safe-area inset sits outside the scroll view, so scrolled content never slides under the status bar.
  const padding = {
    paddingTop: Math.max(size.screenTop - insets.top, 12),
    paddingHorizontal: size.screenPadding,
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          // Number pads on iOS have no Done key; scrolling closes the keyboard.
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[padding, styles.scrollContent, contentStyle]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, padding, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View
          style={{
            paddingHorizontal: size.screenPadding,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16),
          }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
});
