import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AccountIcon } from '@/components/AccountIcon';
import { AmountText } from '@/components/AmountText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import type { Account } from '@/db/types';
import { useAccountName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { useFormatter } from '@/lib/format';
import { accountBalances, totalBalance } from '@/lib/stats';
import { activeAccounts, useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';

const RECENT_TRANSFERS = 20;

/**
 * Every account with its balance. The total counts active accounts with "Include in total" on; archived accounts
 * get their own muted section and stay editable, so they can be restored.
 */
export default function Accounts() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const f = useFormatter();
  const format = useDateFormat();
  const accountName = useAccountName();
  const accounts = useData((s) => s.accounts);
  const transactions = useData((s) => s.transactions);
  const transfers = useData((s) => s.transfers);

  const balances = useMemo(
    () => accountBalances(accounts, transactions, transfers),
    [accounts, transactions, transfers],
  );
  const active = activeAccounts(accounts);
  const archived = accounts.filter((a) => a.archived);
  const counted = active.filter((a) => a.includeInTotal).length;
  const accountById = new Map(accounts.map((a) => [a.id, a]));

  const open = (account: Account) => router.push({ pathname: '/accounts/edit', params: { id: account.id } });

  const row = (account: Account) => {
    const last4 = account.last4 ? ` ·· ${account.last4}` : '';
    const subtitle = account.archived
      ? undefined
      : !account.includeInTotal
        ? t('accounts.notInTotal')
        : last4
          ? t(`accounts.kinds.${account.kind}`) + last4
          : undefined;
    return (
      <ListRow
        key={account.id}
        leading={<AccountIcon kind={account.kind} muted={account.archived} />}
        title={accountName(account)}
        subtitle={subtitle}
        trailing={<AmountText amount={balances.get(account.id) ?? 0} color={account.archived ? 'muted' : 'text'} />}
        chevron
        onPress={() => open(account)}
      />
    );
  };

  return (
    <Screen contentStyle={styles.content}>
      <Header
        back
        title={t('accounts.title')}
        action={
          <IconButton
            icon="plus"
            variant="accent"
            label={t('accounts.add')}
            onPress={() => router.push('/accounts/edit')}
          />
        }
      />

      <Card size="large" style={[styles.total, { backgroundColor: colors.accent, borderColor: colors.accent }]}>
        <Txt variant="label" color="onAccent">
          {t('accounts.total')}
        </Txt>
        <AmountText amount={totalBalance(accounts, balances)} size="large" color="onAccent" style={styles.start} />
        <Txt variant="label" color="onAccent">
          {t('accounts.totalSub', { count: counted, n: f.integer(counted) })}
        </Txt>
      </Card>

      <Card padding={0} style={styles.card}>
        {active.map(row)}
      </Card>

      <Button
        label={t('accounts.transfer')}
        variant="secondary"
        disabled={active.length < 2}
        onPress={() => router.push('/transfer')}
      />

      {archived.length > 0 ? (
        <View style={styles.section}>
          <Txt variant="label" weight="semibold" color="muted">
            {t('accounts.archived')}
          </Txt>
          <Card padding={0} style={[styles.card, styles.muted]}>
            {archived.map(row)}
          </Card>
        </View>
      ) : null}

      {transfers.length > 0 ? (
        <View style={styles.section}>
          <Txt variant="label" weight="semibold" color="muted">
            {t('accounts.recentTransfers')}
          </Txt>
          <Card padding={0} style={styles.card}>
            {transfers.slice(0, RECENT_TRANSFERS).map((transfer) => {
              const details = [format.relativeDay(transfer.date)];
              if (transfer.fee > 0) details.push(t('accounts.feeMeta', { amount: f.inline(transfer.fee) }));
              if (transfer.note.trim()) details.push(transfer.note.trim());
              return (
                <ListRow
                  key={transfer.id}
                  leading={
                    <View style={[styles.transferIcon, { backgroundColor: colors.surface2 }]}>
                      <Icon name="transfer" color={colors.text} size={22} />
                    </View>
                  }
                  title={t('accounts.transferTitle', {
                    from: accountName(accountById.get(transfer.fromAccountId)),
                    to: accountName(accountById.get(transfer.toAccountId)),
                  })}
                  subtitle={details.join(' · ')}
                  trailing={<AmountText amount={transfer.amount} />}
                  onPress={() => router.push({ pathname: '/transfer', params: { id: transfer.id } })}
                />
              );
            })}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  total: { gap: 4 },
  // Amounts are left-to-right text; this keeps them on the leading edge in both directions.
  start: { alignSelf: 'flex-start' },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  muted: { opacity: 0.75 },
  section: { gap: 8 },
  transferIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
