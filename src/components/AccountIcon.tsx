import { StyleSheet, View } from 'react-native';

import type { AccountKind } from '@/db/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, size } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

export const ACCOUNT_ICONS: Record<AccountKind, IconName> = {
  cash: 'cash',
  bank: 'bankCard',
  instapay: 'instapay',
  wallet: 'wallet',
};

/** 44x44 tile with the account type's icon. Muted for archived accounts. */
export function AccountIcon({ kind, muted = false, selected = false }: { kind: AccountKind; muted?: boolean; selected?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: selected ? colors.accent : colors.surface2 }]}>
      <Icon name={ACCOUNT_ICONS[kind]} color={selected ? colors.onAccent : muted ? colors.muted : colors.text} size={22} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: size.chip, height: size.chip, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
});
