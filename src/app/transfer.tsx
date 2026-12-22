import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { AccountChips } from '@/components/AccountChips';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Input } from '@/components/Input';
import { AmountEntry, Keypad } from '@/components/Keypad';
import { ListRow } from '@/components/ListRow';
import { MoneyField } from '@/components/MoneyField';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { NOTE_MAX_LENGTH, type Account } from '@/db/types';
import { notifyBudgetChanges } from '@/lib/alerts';
import { entryToMinor, minorToEntry, pressKey } from '@/lib/amountEntry';
import { useAccountName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { MINOR_UNITS, useFormatter } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import { accountBalances } from '@/lib/stats';
import { activeAccounts, useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

/** Keeps the time of day from `current` and takes the calendar day from `picked`. */
function withDay(current: number, picked: Date): number {
  const next = new Date(current);
  next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  return next.getTime();
}

/**
 * Moves money between two accounts, or edits the transfer named by the `id` param. A fee is saved as a Bills
 * expense on the "from" account. Going over the "from" balance warns but does not block saving.
 */
export default function TransferScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { colors, name: themeName } = useTheme();
  const f = useFormatter();
  const format = useDateFormat();
  const accountName = useAccountName();
  const language = useSettings((s) => s.language);
  const currency = useSettings((s) => s.currency);
  const { id } = useLocalSearchParams<{ id?: string }>();

  const accounts = useData((s) => s.accounts);
  const transactions = useData((s) => s.transactions);
  const transfers = useData((s) => s.transfers);
  const existing = transfers.find((tr) => tr.id === id);
  const addTransfer = useData((s) => s.addTransfer);
  const updateTransfer = useData((s) => s.updateTransfer);
  const removeTransfer = useData((s) => s.removeTransfer);

  const choices = accounts.filter(
    (a) => !a.archived || a.id === existing?.fromAccountId || a.id === existing?.toAccountId,
  );
  const active = activeAccounts(accounts);
  const [fromId, setFromId] = useState<string | null>(existing?.fromAccountId ?? active[0]?.id ?? null);
  const [toId, setToId] = useState<string | null>(existing?.toAccountId ?? active[1]?.id ?? null);
  const [entry, setEntry] = useState(() => minorToEntry(existing?.amount ?? 0));
  const [fee, setFee] = useState(() => minorToEntry(existing?.fee ?? 0));
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(() => existing?.date ?? Date.now());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const saved = useRef(false);

  // When editing, "before" leaves out this transfer's own effect (and its fee).
  const balances = useMemo(
    () =>
      accountBalances(
        accounts,
        transactions.filter((tx) => existing == null || tx.transferId !== existing.id),
        transfers.filter((tr) => tr.id !== existing?.id),
      ),
    [accounts, transactions, transfers, existing],
  );

  const amount = entryToMinor(entry);
  const feeMinor = entryToMinor(fee);
  const from = accounts.find((a) => a.id === fromId);
  const to = accounts.find((a) => a.id === toId);
  const fromBefore = from ? (balances.get(from.id) ?? 0) : 0;
  const toBefore = to ? (balances.get(to.id) ?? 0) : 0;
  const overdraws = from != null && amount > 0 && amount + feeMinor > fromBefore;
  const canSave = from != null && to != null && from.id !== to.id && amount > 0;
  const quickAmounts = (currency ?? 'EGP') === 'EGP' ? [500, 1000, 2000] : [50, 100, 200];

  // Picking the account already on the other side swaps them.
  const pickFrom = (account: Account) => {
    if (account.id === toId) setToId(fromId);
    setFromId(account.id);
  };
  const pickTo = (account: Account) => {
    if (account.id === fromId) setFromId(toId);
    setToId(account.id);
  };

  const save = () => {
    if (!canSave || !from || !to || saved.current) return;
    saved.current = true;
    const before = useData.getState().transactions;
    const input = {
      fromAccountId: from.id,
      toAccountId: to.id,
      amount,
      fee: feeMinor,
      note: note.trim(),
      date,
    };
    if (existing) updateTransfer(existing.id, input);
    else addTransfer(input);
    // The fee counts towards budgets.
    notifyBudgetChanges(before);
    goBack();
  };

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: new Date(date),
        mode: 'date',
        maximumDate: new Date(),
        onValueChange: (_event, picked) => setDate(withDay(date, picked)),
      });
    } else {
      setPickerOpen(true);
    }
  };

  const preview = (account: Account | undefined, before: number, change: number) =>
    account ? (
      <View
        style={styles.previewRow}
        accessible
        accessibilityLabel={t('transfer.afterSpoken', {
          account: accountName(account),
          before: f.money(before),
          after: f.money(before + change),
        })}>
        <Txt weight="medium" numberOfLines={1} style={styles.flex}>
          {accountName(account)}
        </Txt>
        <Txt variant="label" color="muted" style={styles.ltr}>
          {`${f.money(before)}  →  `}
        </Txt>
        <Txt variant="label" weight="semibold" color={before + change < 0 ? 'warn' : 'text'} style={styles.ltr}>
          {f.money(before + change)}
        </Txt>
      </View>
    ) : null;

  return (
    <Screen
      contentStyle={styles.content}
      footer={<Button label={t(existing ? 'add.saveChanges' : 'transfer.save')} disabled={!canSave} onPress={save} />}>
      <Header
        back
        title={t(existing ? 'transfer.editTitle' : 'transfer.newTitle')}
        action={
          existing ? (
            <IconButton icon="trash" label={t('transfer.delete')} tint={colors.warn} onPress={() => setConfirming(true)} />
          ) : null
        }
      />

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('transfer.from')}
        </Txt>
        <AccountChips accounts={choices} balances={balances} selectedId={fromId} onPress={pickFrom} />
      </View>
      <View style={styles.swap}>
        <IconButton
          icon="swap"
          label={t('transfer.swap')}
          onPress={() => {
            setFromId(toId);
            setToId(fromId);
          }}
        />
      </View>
      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('transfer.to')}
        </Txt>
        <AccountChips accounts={choices} balances={balances} selectedId={toId} onPress={pickTo} />
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('transfer.amount')}
        </Txt>
        <AmountEntry entry={entry} />
        <View style={styles.quick}>
          {quickAmounts.map((value) => (
            <Chip
              key={value}
              label={f.number(value * MINOR_UNITS)}
              selected={amount === value * MINOR_UNITS}
              onPress={() => setEntry(String(value))}
            />
          ))}
        </View>
        <Keypad
          deleteLabel={t('add.keyDelete')}
          pointLabel={t('add.keyPoint')}
          onKey={(key) => setEntry(pressKey(entry, key))}
        />
        {overdraws ? (
          <Txt variant="label" color="warn" accessibilityLiveRegion="polite">
            {t('transfer.overdraw', { account: accountName(from), balance: f.inline(fromBefore) })}
          </Txt>
        ) : null}
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('transfer.fee')}
        </Txt>
        <MoneyField value={fee} onChange={setFee} accessibilityLabel={t('transfer.fee')} testID="transfer-fee" />
        <Txt variant="caption" color="muted">
          {t('transfer.feeHint')}
        </Txt>
      </View>

      <Input
        value={note}
        onChangeText={setNote}
        placeholder={t('add.notePlaceholder')}
        accessibilityLabel={t('transfer.note')}
        maxLength={NOTE_MAX_LENGTH}
        returnKeyType="done"
      />

      <Card padding={0} style={styles.card}>
        <ListRow
          title={t('transfer.date')}
          trailing={
            <Txt variant="label" weight="medium">
              {format.shortDate(date)}
            </Txt>
          }
          onPress={Platform.OS === 'web' ? undefined : openDatePicker}
        />
      </Card>

      {from && to && amount > 0 ? (
        <Card style={styles.previewCard}>
          <Txt variant="label" color="muted">
            {t('transfer.after')}
          </Txt>
          {preview(from, fromBefore, -(amount + feeMinor))}
          {preview(to, toBefore, amount)}
        </Card>
      ) : null}

      <ConfirmSheet
        visible={confirming}
        title={t('transfer.deleteTitle')}
        body={
          existing && existing.fee > 0
            ? t('transfer.deleteBodyFee', { fee: f.inline(existing.fee) })
            : t('transfer.deleteBody')
        }
        onClose={() => setConfirming(false)}
        actions={[
          {
            label: t('transfer.delete'),
            variant: 'danger',
            onPress: () => {
              if (!existing) return;
              removeTransfer(existing.id);
              goBack();
            },
          },
        ]}
      />

      {/* iOS only: Android uses the system date dialog opened in openDatePicker. */}
      {Platform.OS === 'ios' ? (
        <BottomSheet visible={pickerOpen} onClose={() => setPickerOpen(false)}>
          <DateTimePicker
            value={new Date(date)}
            mode="date"
            display="inline"
            maximumDate={new Date()}
            locale={language}
            themeVariant={themeName}
            accentColor={colors.text}
            onValueChange={(_event, picked) => setDate(withDay(date, picked))}
          />
        </BottomSheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  group: { gap: 8 },
  swap: { alignItems: 'center', marginVertical: -8 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  previewCard: { gap: 10 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  ltr: { writingDirection: 'ltr' },
});
