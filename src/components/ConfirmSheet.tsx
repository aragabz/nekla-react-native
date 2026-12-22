import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Txt } from './Txt';

export type SheetAction = {
  label: string;
  onPress: () => void;
  /** 'danger' is drawn in the warning colour; 'primary' uses the accent fill. */
  variant?: 'primary' | 'secondary' | 'danger';
};

type ConfirmSheetProps = {
  visible: boolean;
  title: string;
  body?: string;
  /** Shown top to bottom; Cancel is added last. */
  actions: SheetAction[];
  onClose: () => void;
};

/** A bottom sheet that asks before something happens, saying what will change. */
export function ConfirmSheet({ visible, title, body, actions, onClose }: ConfirmSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={onClose} showDone={false}>
      <View style={styles.text}>
        <Txt variant="heading" accessibilityRole="header">
          {title}
        </Txt>
        {body ? <Txt color="muted">{body}</Txt> : null}
      </View>
      {actions.map((action) => (
        <Button
          key={action.label}
          label={action.label}
          variant={action.variant ?? 'secondary'}
          onPress={() => {
            onClose();
            action.onPress();
          }}
        />
      ))}
      <Button label={t('common.cancel')} variant="link" onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  text: { gap: 6, paddingBottom: 8 },
});
