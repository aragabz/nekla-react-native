import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AccountIcon } from '@/components/AccountIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmSheet, type SheetAction } from '@/components/ConfirmSheet';
import { Header } from '@/components/Header';
import { Input } from '@/components/Input';
import { MoneyField } from '@/components/MoneyField';
import { Screen } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { ToggleRow } from '@/components/ToggleRow';
import { Txt } from '@/components/Txt';
import { ACCOUNT_KINDS, NAME_MAX_LENGTH, supportsLast4, type AccountKind } from '@/db/types';
import { digitsOnly, entryToMinor, minorToEntry } from '@/lib/amountEntry';
import { accountDisplayName } from '@/lib/categories';
import { useGoBack } from '@/lib/navigation';
import { accountBalances } from '@/lib/stats';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Sheet = { title: string; body: string; actions: SheetAction[] } | null;

/** Creates an account, or edits the one named by the `id` param. */
export default function EditAccount() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const accounts = useData((s) => s.accounts);
  const transactions = useData((s) => s.transactions);
  const transfers = useData((s) => s.transfers);
  const existing = accounts.find((a) => a.id === id);
  const addAccount = useData((s) => s.addAccount);
  const updateAccount = useData((s) => s.updateAccount);
  const setAccountArchived = useData((s) => s.setAccountArchived);
  const removeAccount = useData((s) => s.removeAccount);

  const currentBalance = useMemo(
    () => (existing ? (accountBalances([existing], transactions, transfers).get(existing.id) ?? 0) : 0),
    [existing, transactions, transfers],
  );

  /** "Mobile wallet", or "Mobile wallet 2" when that type already exists. */
  const suggestedName = (kind: AccountKind) => {
    const base = t(`accounts.kinds.${kind}`);
    const sameKind = accounts.filter((a) => a.kind === kind && a.id !== existing?.id).length;
    return sameKind === 0 ? base : t('accounts.numberedName', { name: base, n: sameKind + 1 });
  };

  const [kind, setKind] = useState<AccountKind>(existing?.kind ?? 'cash');
  const [name, setName] = useState(() => (existing ? accountDisplayName(existing, t) : suggestedName('cash')));
  // A new account's name follows its type until the user types one.
  const [nameEdited, setNameEdited] = useState(existing != null);
  const [balance, setBalance] = useState(() => minorToEntry(currentBalance));
  const [last4, setLast4] = useState(existing?.last4 ?? '');
  const [includeInTotal, setIncludeInTotal] = useState(existing?.includeInTotal ?? true);
  const [sheet, setSheet] = useState<Sheet>(null);
  const saved = useRef(false);

  const trimmed = name.trim();
  const last4Valid = last4 === '' || /^\d{4}$/.test(last4);
  const canSave = trimmed !== '' && last4Valid;

  const changeKind = (next: AccountKind) => {
    setKind(next);
    if (!nameEdited) setName(suggestedName(next));
  };

  const save = () => {
    if (!canSave || saved.current) return;
    saved.current = true;
    // A starter account keeps no name of its own while it still shows its translated one.
    const keepsSeedName =
      existing?.name == null && existing?.seedKey != null && trimmed === t(`accounts.kinds.${existing.seedKey}`);
    const input = {
      name: keepsSeedName ? null : trimmed,
      kind,
      last4: supportsLast4(kind) && last4 !== '' ? last4 : null,
      includeInTotal,
    };
    const typed = entryToMinor(balance);
    if (existing) {
      // Changing the balance moves only the opening balance; transactions are untouched.
      updateAccount(existing.id, input, existing.openingBalance + (typed - currentBalance));
    } else {
      addAccount(input, typed);
    }
    goBack();
  };

  const archive = (archived: boolean) => {
    if (!existing) return;
    if (setAccountArchived(existing.id, archived) === 'lastActive') {
      showToast(t('accounts.lastActive'));
      return;
    }
    goBack();
  };

  const confirmDelete = () => {
    if (!existing) return;
    const accountName = accountDisplayName(existing, t);
    setSheet({
      title: t('accounts.deleteTitle', { name: accountName }),
      body: t('accounts.deleteBody'),
      actions: [
        {
          label: t('accounts.delete'),
          variant: 'danger',
          onPress: () => {
            const result = removeAccount(existing.id);
            if (result === 'ok') goBack();
            else if (result === 'lastActive') showToast(t('accounts.lastActive'));
            else {
              // It has history: explain why, and offer Archive in the same sheet.
              setSheet({
                title: t('accounts.inUseTitle'),
                body: t('accounts.inUseBody', { name: accountName }),
                actions: existing.archived ? [] : [{ label: t('accounts.archive'), onPress: () => archive(true) }],
              });
            }
          },
        },
      ],
    });
  };

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          label={t(existing ? 'accounts.saveChanges' : 'accounts.saveNew')}
          disabled={!canSave}
          onPress={save}
        />
      }>
      <Header back title={t(existing ? 'accounts.editTitle' : 'accounts.newTitle')} />

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('accounts.type')}
        </Txt>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {ACCOUNT_KINDS.map((option) => {
            const selected = option === kind;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(`accounts.kinds.${option}`)}
                onPress={() => changeKind(option)}
                style={[
                  styles.type,
                  {
                    backgroundColor: selected ? colors.accent : colors.surface,
                    borderColor: selected ? colors.accent : colors.line,
                  },
                ]}>
                <AccountIcon kind={option} selected={selected} />
                <View style={styles.flex}>
                  <Txt variant="label" weight="semibold" color={selected ? 'onAccent' : 'text'} numberOfLines={1}>
                    {t(`accounts.kinds.${option}`)}
                  </Txt>
                  <Txt variant="caption" color={selected ? 'onAccent' : 'muted'} numberOfLines={1}>
                    {t(`accounts.kindHints.${option}`)}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('accounts.name')}
        </Txt>
        <Input
          value={name}
          onChangeText={(next) => {
            setName(next);
            setNameEdited(true);
          }}
          placeholder={t('accounts.nameHint')}
          accessibilityLabel={t('accounts.name')}
          maxLength={NAME_MAX_LENGTH}
          returnKeyType="done"
        />
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('accounts.currentBalance')}
        </Txt>
        <MoneyField
          value={balance}
          onChange={setBalance}
          allowNegative
          accessibilityLabel={t('accounts.currentBalance')}
        />
        {existing ? (
          <Txt variant="caption" color="muted">
            {t('accounts.balanceHintEdit')}
          </Txt>
        ) : null}
      </View>

      {supportsLast4(kind) ? (
        <View style={styles.group}>
          <Txt variant="label" color="muted">
            {t('accounts.last4')}
          </Txt>
          <Input
            value={last4}
            onChangeText={(text) => setLast4(digitsOnly(text).slice(0, 4))}
            keyboardType="number-pad"
            maxLength={4}
            accessibilityLabel={t('accounts.last4')}
            style={styles.ltrInput}
          />
          <Txt variant="caption" color="muted">
            {t('accounts.last4Hint')}
          </Txt>
        </View>
      ) : null}

      <Card padding={0} style={styles.card}>
        <ToggleRow
          title={t('accounts.include')}
          subtitle={t('accounts.includeSub')}
          value={includeInTotal}
          onChange={setIncludeInTotal}
        />
      </Card>

      {existing ? (
        <View style={styles.actions}>
          <Button
            label={t(existing.archived ? 'accounts.unarchive' : 'accounts.archive')}
            variant="secondary"
            onPress={() => archive(!existing.archived)}
          />
          <Button label={t('accounts.delete')} variant="danger" onPress={confirmDelete} />
        </View>
      ) : null}

      <ConfirmSheet
        visible={sheet != null}
        title={sheet?.title ?? ''}
        body={sheet?.body}
        actions={sheet?.actions ?? []}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  group: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  type: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.button,
    borderWidth: 1.5,
  },
  flex: { flex: 1 },
  ltrInput: { textAlign: I18nManager.isRTL ? 'right' : 'left', writingDirection: 'ltr' },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  actions: { gap: 4 },
});
