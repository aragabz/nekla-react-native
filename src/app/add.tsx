import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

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
import type { Frequency, TransactionType } from '@/db/types';
import { notifyBudgetChanges } from '@/lib/alerts';
import { entryToMinor, minorToEntry, pressKey } from '@/lib/amountEntry';
import { useDateFormat } from '@/lib/dates';
import { useGoBack } from '@/lib/navigation';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

const NOTE_MAX_LENGTH = 80;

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
  const goBack = useGoBack();
  const format = useDateFormat();
  const { colors, name: themeName } = useTheme();
  const language = useSettings((s) => s.language);
  const { id } = useLocalSearchParams<{ id?: string }>();

  const categories = useData((s) => s.categories);
  const existing = useData((s) => (id ? s.transactions.find((tx) => tx.id === id) : undefined));
  const addTransaction = useData((s) => s.addTransaction);
  const updateTransaction = useData((s) => s.updateTransaction);
  const removeTransaction = useData((s) => s.removeTransaction);
  const addRecurring = useData((s) => s.addRecurring);

  const [type, setType] = useState<TransactionType>(existing?.type ?? 'expense');
  const [entry, setEntry] = useState(() => minorToEntry(existing?.amount ?? 0));
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(() => existing?.date ?? Date.now());
  const [repeat, setRepeat] = useState<Repeat>('never');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);

  const isEdit = existing != null;
  const isIncome = type === 'income';
  const amount = entryToMinor(entry);
  const choices = categories.filter((c) => c.kind === type);

  const changeType = (next: TransactionType) => {
    setType(next);
    // Expense and income have separate categories, so the choice cannot carry over.
    setCategoryId(null);
  };

  const save = () => {
    if (amount <= 0) return;
    const before = useData.getState().transactions;
    const input = { type, amount, categoryId, note: note.trim(), date };
    if (existing) {
      updateTransaction(existing.id, input);
    } else {
      addTransaction(input);
      // This transaction is the first occurrence; the rule adds the following ones.
      if (repeat !== 'never') addRecurring({ ...input, frequency: repeat, startDate: date, runs: 1 });
    }
    notifyBudgetChanges(before);
    goBack();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('add.deleteTitle'), t('add.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeTransaction(existing.id);
          goBack();
        },
      },
    ]);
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
          <Keypad deleteLabel={t('add.keyDelete')} onKey={(key) => setEntry(pressKey(entry, key))} />
          <Button
            label={t(isEdit ? 'add.saveChanges' : isIncome ? 'add.saveIncome' : 'add.saveExpense')}
            disabled={amount <= 0}
            onPress={save}
          />
        </View>
      }>
      <Header
        size="compact"
        title={t(isEdit ? 'add.titleEdit' : isIncome ? 'add.titleIncome' : 'add.titleExpense')}
        action={
          <View style={styles.actions}>
            {isEdit ? (
              <IconButton icon="trash" label={t('add.delete')} tint={colors.warn} onPress={confirmDelete} />
            ) : null}
            <IconButton icon="close" label={t('common.cancel')} onPress={goBack} />
          </View>
        }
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

      {choices.length > 0 ? (
        <View style={styles.group}>
          <Txt variant="label" color="muted">
            {t('budgets.category')}
          </Txt>
          <CategoryPicker
            horizontal
            categories={choices}
            selectedId={categoryId}
            onSelect={(next) => setCategoryId(next === categoryId ? null : next)}
          />
        </View>
      ) : null}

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
  content: { gap: 16 },
  footer: { gap: 12 },
  actions: { flexDirection: 'row', gap: 8 },
  group: { gap: 8 },
  pair: { flexDirection: 'row', gap: 12 },
  field: { flex: 1 },
  fieldCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fieldText: { flex: 1 },
  choices: { gap: 10, paddingBottom: 8 },
});
