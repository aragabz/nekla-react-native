import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Account } from '@/db/types';
import { useAccountName } from '@/lib/categories';
import { useFormatter } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { ACCOUNT_ICONS } from './AccountIcon';
import { Icon } from './Icon';
import { Txt } from './Txt';

type AccountChipsProps = {
  accounts: Account[];
  /** Shown under each name when given. */
  balances?: Map<string, number>;
  selectedId?: string | null;
  onPress: (account: Account) => void;
  /** Accessibility role of each chip: a choice ('radio') or a link to the account ('button'). */
  role?: 'radio' | 'button';
};

/** A row of account chips that scrolls sideways: icon, name and optionally the balance. */
export function AccountChips({ accounts, balances, selectedId, onPress, role = 'radio' }: AccountChipsProps) {
  const { colors } = useTheme();
  const f = useFormatter();
  const accountName = useAccountName();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole={role === 'radio' ? 'radiogroup' : undefined}
      contentContainerStyle={styles.row}>
      {accounts.map((account) => {
        const selected = account.id === selectedId;
        const name = accountName(account);
        const balance = balances?.get(account.id);
        return (
          <Pressable
            key={account.id}
            accessibilityRole={role}
            accessibilityState={role === 'radio' ? { selected } : undefined}
            accessibilityLabel={balance == null ? name : `${name}, ${f.money(balance)}`}
            onPress={() => onPress(account)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.accent : colors.surface,
                borderColor: selected ? colors.accent : colors.line,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Icon name={ACCOUNT_ICONS[account.kind]} color={selected ? colors.onAccent : colors.muted} size={20} />
            <View style={styles.text}>
              <Txt variant="label" weight="semibold" color={selected ? 'onAccent' : 'text'} numberOfLines={1}>
                {name}
              </Txt>
              {balance != null ? (
                <Txt variant="caption" color={selected ? 'onAccent' : 'muted'} numberOfLines={1} style={styles.ltr}>
                  {f.money(balance)}
                </Txt>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  chip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.input,
    borderWidth: 1.5,
    maxWidth: 220,
  },
  text: { flexShrink: 1 },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
});
