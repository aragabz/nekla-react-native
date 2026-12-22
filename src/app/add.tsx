import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AccountChips } from '@/components/AccountChips';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CategoryPicker } from '@/components/CategoryPicker';
import { Header } from '@/components/Header';
import { Icon, type IconName } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Input } from '@/components/Input';
import { AmountEntry, Keypad } from '@/components/Keypad';
import { RadioRow } from '@/components/RadioRow';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import { NOTE_MAX_LENGTH, type Frequency, type TransactionType } from '@/db/types';
import { notifyBudgetChanges } from '@/lib/alerts';
import { entryToMinor, minorToEntry, pressKey } from '@/lib/amountEntry';
import { useDateFormat } from '@/lib/dates';
import { useGoBack } from '@/lib/navigation';
import { refreshDailyReminder } from '@/lib/notifications';
import { activeAccounts, useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Repeat = 'never' | Frequency;
const REPEATS: Repeat[] = ['never', 'weekly', 'monthly', 'yearly'];

type FieldProps = { icon: IconName; label: string; value: string; onPress?: () => void };

/** A compact tappable card showing a setting and its current value. */
function Field({ icon, label, value, onPress }: FieldProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.field, { opacity: pressed ? 0.7 : 1 }]}>
      <Card padding={12} style={styles.fieldCard}>
        <Icon name={icon} color={colors.muted} size={22} />
        <View style={styles.fieldText}>
          <Txt variant="caption" color="muted" numberOfLines={1}>
            {label}
          </Txt>
          <Txt variant="label" weight="semibold" color="text" numberOfLines={1}>
            {value}
          </Txt>
        </View>
      </Card>
    </Pressable>
  );
}

/** Keeps the time of day from `current` and takes the calendar day from `picked`. */
function withDay(current: number, picked: Date): number {
  const next = new Date(current);
  next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  return next.getTime();
}

/** Adds a transaction, or edits the one named by the `id` param. */
export default function Add() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const format = useDateFormat();
  const { colors, name: themeName } = useTheme();
  const language = useSettings((s) => s.language);
  const lastAccountId = useSettings((s) => s.lastAccountId);
  const { id } = useLocalSearchParams<{ id?: string }>();

  const categories = useData((s) => s.categories);
  const accounts = useData((s) => s.accounts);
  const existing = useData((s) => (id ? s.transactions.find((tx) => tx.id === id) : undefined));
  const addTransaction = useData((s) => s.addTransaction);
  const updateTransaction = useData((s) => s.updateTransaction);

  const active = activeAccounts(accounts);
  // A new transaction starts on the last-used active account.
  const startAccount = existing?.accountId ?? active.find((a) => a.id === lastAccountId)?.id ?? active[0]?.id ?? null;

  const [type, setType] = useState<TransactionType>(existing?.type ?? 'expense');
  const [entry, setEntry] = useState(() => minorToEntry(existing?.amount ?? 0));
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId ?? null);
  const [accountId, setAccountId] = useState<string | null>(startAccount);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(() => existing?.date ?? Date.now());
  const [repeat, setRepeat] = useState<Repeat>('never');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  // Stays set after a successful save, so a second tap before the screen closes cannot save again.
  const saved = useRef(false);

  const isEdit = existing != null;
  const isIncome = type === 'income';
  const amount = entryToMinor(entry);
  const choices = categories.filter((c) => c.kind === type);
  // Archived accounts can't take new transactions, but one being edited keeps its account in the list.
  const accountChoices = accounts.filter((a) => !a.archived || a.id === existing?.accountId);

  const changeType = (next: TransactionType) => {
    setType(next);
    // Expense and income have separate categories, so the choice cannot carry over.
    setCategoryId(null);
  };

  const save = () => {
    if (amount <= 0 || accountId == null || saved.current) return;
    saved.current = true;
    const before = useData.getState().transactions;
    const input = { type, amount, categoryId, accountId, note: note.trim(), date };
    if (existing) {
      updateTransaction(existing.id, input);
    } else {
      // A repeat's first occurrence is this transaction; the rule adds the following ones.
      addTransaction(input, repeat === 'never' ? undefined : repeat);
      useSettings.getState().setLastAccountId(accountId);
      void refreshDailyReminder().catch(() => undefined);
    }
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

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        // The keypad stays pinned with the save button, so every key is reachable without scrolling.
        <View style={styles.footer}>
          <Keypad
            deleteLabel={t('add.keyDelete')}
            pointLabel={t('add.keyPoint')}
            onKey={(key) => setEntry(pressKey(entry, key))}
          />
          <Button
            label={t(isEdit ? 'add.saveChanges' : isIncome ? 'add.saveIncome' : 'add.saveExpense')}
            disabled={amount <= 0 || accountId == null}
            onPress={save}
          />
        </View>
      }>
      <Header
        size="compact"
        title={t(isEdit ? 'add.titleEdit' : isIncome ? 'add.titleIncome' : 'add.titleExpense')}
        action={<IconButton icon="close" label={t('common.cancel')} onPress={goBack} />}
      />

      <SegmentedControl<TransactionType>
        value={type}
        onChange={changeType}
        options={[
          { value: 'expense', label: t('add.expense') },
          { value: 'income', label: t('add.income') },
        ]}
      />

      <AmountEntry entry={entry} />

      <View style={styles.group}>
        <View style={styles.labelRow}>
          <Txt variant="label" color="muted" style={styles.flex}>
            {t('add.category')}
          </Txt>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/settings/categories')}>
            <Txt variant="label" weight="semibold">
              {t('add.manageCategories')}
            </Txt>
          </Pressable>
        </View>
        <CategoryPicker
          horizontal
          categories={choices}
          selectedId={categoryId}
          // The category is optional: tapping the selected one clears it.
          onSelect={(next) => setCategoryId(next === categoryId ? null : next)}
        />
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t(isIncome ? 'add.receivedIn' : 'add.paidFrom')}
        </Txt>
        <AccountChips accounts={accountChoices} selectedId={accountId} onPress={(account) => setAccountId(account.id)} />
      </View>

      <Input
        value={note}
        onChangeText={setNote}
        placeholder={t('add.notePlaceholder')}
        accessibilityLabel={t('add.note')}
        maxLength={NOTE_MAX_LENGTH}
        returnKeyType="done"
      />

      <View style={styles.pair}>
        <Field
          icon="calendar"
          label={t('add.date')}
          value={format.shortDate(date)}
          onPress={Platform.OS === 'web' ? undefined : openDatePicker}
        />
        {/* A repeat is set when a transaction is created; existing repeats are managed in Settings. */}
        {isEdit ? null : (
          <Field
            icon="repeat"
            label={t('add.repeat')}
            value={t(`recurring.${repeat}`)}
            onPress={() => setRepeatOpen(true)}
          />
        )}
      </View>

      <BottomSheet visible={repeatOpen} onClose={() => setRepeatOpen(false)}>
        <View style={styles.choices} accessibilityRole="radiogroup">
          {REPEATS.map((option) => (
            <RadioRow
              key={option}
              title={t(`recurring.${option}`)}
              selected={repeat === option}
              onPress={() => {
                setRepeat(option);
                setRepeatOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>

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
  content: { gap: 12 },
  footer: { gap: 12 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  group: { gap: 8 },
  pair: { flexDirection: 'row', gap: 12 },
  field: { flex: 1 },
  fieldCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fieldText: { flex: 1 },
  choices: { gap: 10, paddingBottom: 8 },
});
