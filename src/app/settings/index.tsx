import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, StyleSheet, Switch, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Icon, type IconName } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import { changeLanguage } from '@/i18n';
import { getSnapshot } from '@/db/database';
import { useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { authenticate, canUseAppLock } from '@/lib/appLock';
import { pickBackup, shareTextFile } from '@/lib/backup';
import { buildBackup } from '@/lib/backupFormat';
import { buildCsv } from '@/lib/export';
import { formatAmount } from '@/lib/format';
import {
  disableDailyReminder,
  enableDailyReminder,
  ensureNotificationPermission,
  rescheduleDailyReminder,
} from '@/lib/notifications';
import { useData } from '@/stores/data';
import { useSettings, type Language } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemePreference } from '@/theme/tokens';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt variant="label" weight="semibold" color="muted">
        {title}
      </Txt>
      <Card padding={0} style={styles.card}>
        {children}
      </Card>
    </View>
  );
}

/** A setting whose choices are shown inline, under its label. */
function Choice({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.choice}>
      <View style={styles.choiceLabel}>
        <Icon name={icon} color={colors.muted} size={22} />
        <Txt weight="medium">{label}</Txt>
      </View>
      {children}
    </View>
  );
}

type ToggleProps = {
  icon: IconName;
  title: string;
  subtitle?: string;
  value: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
};

/** A setting that is on or off. */
function Toggle({ icon, title, subtitle, value, disabled, onChange }: ToggleProps) {
  const { colors } = useTheme();
  return (
    <ListRow
      leading={<Icon name={icon} color={colors.muted} size={22} />}
      title={title}
      subtitle={subtitle}
      trailing={
        <Switch
          accessibilityLabel={title}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.surface2 }}
          // iOS draws its own thumb and applies a custom colour unreliably, so only Android gets one.
          thumbColor={Platform.OS === 'android' ? (value ? colors.onAccent : colors.muted) : undefined}
          ios_backgroundColor={colors.surface2}
        />
      }
    />
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, name: themeName } = useTheme();
  const format = useDateFormat();
  const categoryName = useCategoryName();

  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const currency = useSettings((s) => s.currency);
  const dailyReminder = useSettings((s) => s.dailyReminder);
  const reminderHour = useSettings((s) => s.reminderHour);
  const reminderMinute = useSettings((s) => s.reminderMinute);
  const budgetAlerts = useSettings((s) => s.budgetAlerts);
  const appLock = useSettings((s) => s.appLock);
  const setTheme = useSettings((s) => s.setTheme);
  const setDailyReminder = useSettings((s) => s.setDailyReminder);
  const setBudgetAlerts = useSettings((s) => s.setBudgetAlerts);
  const setAppLock = useSettings((s) => s.setAppLock);
  const overallBudget = useData((s) => s.overallBudget);
  const categoryCount = useData((s) => s.categories.length);
  const recurringCount = useData((s) => s.recurring.length);

  const [busy, setBusy] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  const reminderTime = new Date();
  reminderTime.setHours(reminderHour, reminderMinute, 0, 0);

  /** Runs one action at a time; `failure` is shown if it throws. */
  const run = async (title: string, failure: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch {
      Alert.alert(title, failure);
    } finally {
      setBusy(false);
    }
  };

  const toggleReminder = (enabled: boolean) =>
    run(t('settings.dailyReminder'), t('settings.reminderDenied'), async () => {
      if (!enabled) {
        await disableDailyReminder();
        setDailyReminder(false);
      } else if (await enableDailyReminder()) {
        setDailyReminder(true);
      } else {
        Alert.alert(t('settings.dailyReminder'), t('settings.reminderDenied'));
      }
    });

  const changeReminderTime = (picked: Date) => {
    useSettings.getState().setReminderTime(picked.getHours(), picked.getMinutes());
    // If rescheduling fails the old time stays scheduled; the next app start schedules the new one.
    void rescheduleDailyReminder().catch(() => undefined);
  };

  const openTimePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: reminderTime,
        mode: 'time',
        onValueChange: (_event, picked) => changeReminderTime(picked),
      });
    } else {
      setTimePickerOpen(true);
    }
  };

  const toggleBudgetAlerts = (enabled: boolean) =>
    run(t('settings.budgetAlerts'), t('settings.reminderDenied'), async () => {
      if (!enabled || (await ensureNotificationPermission())) setBudgetAlerts(enabled);
      else Alert.alert(t('settings.budgetAlerts'), t('settings.reminderDenied'));
    });

  const toggleAppLock = (enabled: boolean) =>
    run(t('settings.appLock'), t('settings.appLockUnavailable'), async () => {
      if (!(await canUseAppLock())) {
        Alert.alert(t('settings.appLock'), t('settings.appLockUnavailable'));
        return;
      }
      // Turning the lock on or off needs the same proof as opening the app.
      if (await authenticate(t('lock.prompt'))) setAppLock(enabled);
    });

  const exportCsv = () =>
    run(t('settings.export'), t('settings.exportFailed'), async () => {
      const { transactions, categories } = useData.getState();
      if (transactions.length === 0) {
        Alert.alert(t('settings.export'), t('settings.exportEmpty'));
        return;
      }
      const csv = buildCsv(transactions, categories, currency, categoryName);
      await shareTextFile('expenses', 'csv', csv, t('settings.export'));
    });

  const backUp = () =>
    run(t('settings.backup'), t('settings.exportFailed'), async () => {
      // Read from the database, not the screen state, so the file holds exactly what is stored.
      await shareTextFile('expense-backup', 'json', buildBackup(getSnapshot(), currency), t('settings.backup'));
    });

  const restore = () =>
    run(t('settings.restore'), t('settings.restoreInvalid'), async () => {
      const backup = await pickBackup();
      if (!backup) return;
      const count = backup.snapshot.transactions.length;
      Alert.alert(t('settings.restoreTitle'), t('settings.restoreBody', { count }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.restoreConfirm'),
          style: 'destructive',
          onPress: () => {
            try {
              useData.getState().restore(backup.snapshot);
              if (backup.currency) useSettings.getState().setCurrency(backup.currency);
              Alert.alert(t('settings.restore'), t('settings.restoreDone', { count }));
            } catch {
              Alert.alert(t('settings.restore'), t('settings.restoreInvalid'));
            }
          },
        },
      ]);
    });

  const value = (text: string | number) => (
    <Txt variant="label" color="muted">
      {text}
    </Txt>
  );

  return (
    <Screen contentStyle={styles.content}>
      <Header back title={t('settings.title')} />

      <Section title={t('settings.general')}>
        <Choice icon="globe" label={t('settings.language')}>
          <SegmentedControl<Language>
            value={language}
            onChange={(next) => void changeLanguage(next)}
            options={[
              { value: 'en', label: t('languages.en') },
              { value: 'ar', label: t('languages.ar') },
            ]}
          />
        </Choice>
        <Choice icon="moon" label={t('settings.theme')}>
          <SegmentedControl<ThemePreference>
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: t('themes.system') },
              { value: 'light', label: t('themes.light') },
              { value: 'dark', label: t('themes.dark') },
            ]}
          />
        </Choice>
        {Platform.OS === 'web' ? null : (
          <Toggle
            icon="lock"
            title={t('settings.appLock')}
            subtitle={t('settings.appLockHint')}
            value={appLock}
            disabled={busy}
            onChange={(next) => void toggleAppLock(next)}
          />
        )}
      </Section>

      <Section title={t('settings.money')}>
        <ListRow
          leading={<Icon name="coins" color={colors.muted} size={22} />}
          title={t('settings.currency')}
          trailing={value(currency ?? t('settings.notSet'))}
          chevron
          onPress={() => router.push('/settings/currency')}
        />
        <ListRow
          leading={<Icon name="budgets" color={colors.muted} size={22} />}
          title={t('settings.monthlyBudget')}
          trailing={value(overallBudget != null ? formatAmount(overallBudget, currency) : t('settings.notSet'))}
          chevron
          onPress={() => router.push('/settings/budget')}
        />
        <ListRow
          leading={<Icon name="tag" color={colors.muted} size={22} />}
          title={t('settings.categories')}
          trailing={value(categoryCount)}
          chevron
          onPress={() => router.push('/settings/categories')}
        />
        <ListRow
          leading={<Icon name="repeat" color={colors.muted} size={22} />}
          title={t('recurring.title')}
          trailing={value(recurringCount)}
          chevron
          onPress={() => router.push('/settings/recurring')}
        />
      </Section>

      {Platform.OS === 'web' ? null : (
        <Section title={t('settings.notifications')}>
          <Toggle
            icon="bell"
            title={t('settings.dailyReminder')}
            subtitle={t('settings.dailyReminderHint', { time: format.time(reminderTime) })}
            value={dailyReminder}
            disabled={busy}
            onChange={(next) => void toggleReminder(next)}
          />
          {dailyReminder ? (
            <ListRow
              leading={<Icon name="clock" color={colors.muted} size={22} />}
              title={t('settings.reminderTime')}
              trailing={
                <Txt variant="label" weight="medium" color="text">
                  {format.time(reminderTime)}
                </Txt>
              }
              onPress={openTimePicker}
            />
          ) : null}
          <Toggle
            icon="budgets"
            title={t('settings.budgetAlerts')}
            subtitle={t('settings.budgetAlertsHint')}
            value={budgetAlerts}
            disabled={busy}
            onChange={(next) => void toggleBudgetAlerts(next)}
          />
        </Section>
      )}

      <Section title={t('settings.data')}>
        <ListRow
          leading={<Icon name="download" color={colors.muted} size={22} />}
          title={t('settings.export')}
          chevron
          onPress={() => void exportCsv()}
        />
        <ListRow
          leading={<Icon name="upload" color={colors.muted} size={22} />}
          title={t('settings.backup')}
          subtitle={t('settings.backupHint')}
          chevron
          onPress={() => void backUp()}
        />
        <ListRow
          leading={<Icon name="repeat" color={colors.muted} size={22} />}
          title={t('settings.restore')}
          subtitle={t('settings.restoreHint')}
          chevron
          onPress={() => void restore()}
        />
      </Section>

      {/* iOS only: Android uses the system time dialog opened in openTimePicker. */}
      {Platform.OS === 'ios' ? (
        <BottomSheet visible={timePickerOpen} onClose={() => setTimePickerOpen(false)}>
          <DateTimePicker
            value={reminderTime}
            mode="time"
            display="spinner"
            locale={language}
            themeVariant={themeName}
            onValueChange={(_event, picked) => changeReminderTime(picked)}
          />
        </BottomSheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24 },
  section: { gap: 8 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  choice: { gap: 10, paddingVertical: 12 },
  choiceLabel: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
