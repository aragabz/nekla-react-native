import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Txt } from './Txt';

type ToastState = { message: string | null; id: number; show: (message: string) => void; hide: () => void };

const useToastStore = create<ToastState>()((set, get) => ({
  message: null,
  id: 0,
  show: (message) => set({ message, id: get().id + 1 }),
  hide: () => set({ message: null }),
}));

/** Shows a short message at the bottom of the screen, like a snackbar: saved, exported, restored, errors. */
export function showToast(message: string): void {
  useToastStore.getState().show(message);
}

const DURATION_MS = 3500;

/** Place once, above the navigator. Screen readers announce each message. */
export function ToastHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const message = useToastStore((s) => s.message);
  const id = useToastStore((s) => s.id);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => useToastStore.getState().hide(), DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, id]);

  if (!message) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 16) + 72 }]}>
      <View style={[styles.toast, { backgroundColor: colors.text }]} accessibilityLiveRegion="polite">
        <Txt variant="label" weight="medium" color="bg" accessibilityRole="alert">
          {message}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: size.screenPadding, right: size.screenPadding, alignItems: 'center' },
  toast: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.input, maxWidth: 480 },
});
