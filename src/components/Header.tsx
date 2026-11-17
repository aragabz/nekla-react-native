import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useGoBack } from '@/lib/navigation';

import { IconButton } from './IconButton';
import { Txt } from './Txt';

type HeaderProps = {
  title: string;
  /** Shows a back arrow (mirrored in right-to-left). Defaults to going back (or Home when there is nothing to go back to). */
  back?: boolean;
  onBack?: () => void;
  /** Trailing action, usually an IconButton. */
  action?: ReactNode;
  /** 'large' is for tab screens; 'compact' for pushed screens with a back button. */
  size?: 'large' | 'compact';
};

export function Header({ title, back = false, onBack, action, size = back ? 'compact' : 'large' }: HeaderProps) {
  const goBack = useGoBack();
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {back ? <IconButton icon="back" label={t('common.back')} onPress={onBack ?? goBack} /> : null}
      <Txt variant={size === 'large' ? 'title' : 'heading'} style={styles.title} numberOfLines={1}>
        {title}
      </Txt>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  title: { flex: 1 },
});
