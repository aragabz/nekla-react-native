import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Button } from './Button';

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Shows the Done button under the content. Sheets with their own buttons turn it off. */
  showDone?: boolean;
};

/** A sheet that rises over the screen with a Done button. Tapping outside closes it too. */
export function BottomSheet({ visible, onClose, children, showDone = true }: BottomSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.done')}
        style={[styles.backdrop, { backgroundColor: colors.scrim }]}
        onPress={onClose}
      />
      <View
        accessibilityViewIsModal
        style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 16) }]}>
        {children}
        {showDone ? <Button label={t('common.done')} onPress={onClose} /> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: {
    paddingTop: 12,
    paddingHorizontal: size.screenPadding,
    gap: 8,
    borderTopLeftRadius: radius.cardLarge,
    borderTopRightRadius: radius.cardLarge,
  },
});
