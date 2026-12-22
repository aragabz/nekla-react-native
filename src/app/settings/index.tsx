import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Card } from '@/components/Card';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { Header } from '@/components/Header';
import { Icon, type IconName } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { showToast } from '@/components/Toast';
import { ToggleRow } from '@/components/ToggleRow';
import { Txt } from '@/components/Txt';
import { getSnapshot } from '@/db/database';
import { changeLanguage } from '@/i18n';
import { authenticate, canUseAppLock } from '@/lib/appLock';
import { pickBackup, ReadFailedError, shareTextFile } from '@/lib/backup';
import { BackupError, buildBackup, type Backup } from '@/lib/backupFormat';
import { useAccountName, useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { buildCsv } from '@/lib/export';
import { useFormatter } from '@/lib/format';
import {
  disableDailyReminder,
  enableDailyReminder,
  ensureNotificationPermission,
  notificationsAllowed,
  refreshDailyReminder,
  requestOrOpenNotificationSettings,
} from '@/lib/notifications';
import { useData } from '@/stores/data';
import { useSettings, type Language, type NumberStyle } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemePreference } from '@/theme/tokens';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt variant="label" weight="semibold" color="muted" accessibilityRole="header">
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

export default function Settings() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, name: themeName } = useTheme();
  const format = useDateFormat();
  const f = useFormatter();
  const categoryName = useCategoryName();
  const accountName = useAccountName();
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const currency = useSettings((s) => s.currency);
  const numberStyle = useSettings((s) => s.numberStyle);
  const dailyReminder = useSettings((s) => s.dailyReminder);
  const reminderHour = useSettings((s) => s.reminderHour);
  const reminderMinute = useSettings((s) => s.reminderMinute);
  const budgetAlerts = useSettings((s) => s.budgetAlerts);
  const appLock = useSettings((s) => s.appLock);
  const overallBudget = useData((s) => s.overallBudget);
  const accountCount = useData((s) => s.accounts.filter((a) => !a.archived).length);
  const categoryCount = useData((s) => s.categories.length);
  const recurringCount = useData((s) => s.recurring.length);
  const transactionCount = useData((s) => s.transactions.length);

  const [busy, setBusy] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<Backup | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const native = Platform.OS !== 'web';

  // Checked again whenever Settings comes back to the front (e.g. from the system settings page).
  const checkPermission = useCallback(() => {
    if (!native) return;
    void notificationsAllowed().then((allowed) => setBlocked(!allowed));
  }, [native]);
  useFocusEffect(checkPermission);

  const reminderTime = new Date();
  reminderTime.setHours(reminderHour, reminderMinute, 0, 0);

  /** Runs one action at a time; `failure` is shown if it throws. */
  const run = async (failure: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch {
      showToast(failure);
    } finally {
      setBusy(false);
      checkPermission();
    }
  };

  const toggleReminder = (enabled: boolean) =>
    run(t('settings.reminderDenied'), async () => {
      if (!enabled) {
        await disableDailyReminder();
        useSettings.getState().setDailyReminder(false);
      } else if (await enableDailyReminder()) {
        useSettings.getState().setDailyReminder(true);
      } else {
        // The switch stays on so the "Notifications are off" row explains what is missing.
        useSettings.getState().setDailyReminder(true);
      }
    });

  const changeReminderTime = (picked: Date) => {
    useSettings.getState().setReminderTime(picked.getHours(), picked.getMinutes());
    // If rescheduling fails the old time stays scheduled; the next app start schedules the new one.
    void refreshDailyReminder().catch(() => undefined);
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
    run(t('settings.reminderDenied'), async () => {
      useSettings.getState().setBudgetAlerts(enabled);
      // Asked in context, when the user turns alerts on.
      if (enabled) await ensureNotificationPermission();
    });

  const toggleAppLock = (enabled: boolean) =>
    run(t('settings.appLockUnavailable'), async () => {
      if (!(await canUseAppLock())) {
        showToast(t('settings.appLockUnavailable'));
        return;
      }
      // Turning the lock on or off needs the same proof as opening the app.
      if (await authenticate(t('lock.prompt'))) useSettings.getState().setAppLock(enabled);
    });

  const exportCsv = () =>
    run(t('settings.exportFailed'), async () => {
      const { transactions, categories, accounts } = useData.getState();
      if (transactions.length === 0) {
        showToast(t('settings.nothingToExport'));
        return;
      }
      const csv = buildCsv(transactions, categories, accounts, currency, {
        category: categoryName,
        account: accountName,
      });
      await shareTextFile('expenses', 'csv', csv, t('settings.export'));
      showToast(t('settings.exported', { count: transactions.length, n: f.integer(transactions.length) }));
    });

  const backUp = () =>
    run(t('settings.backupFailed'), async () => {
      // Read from the database, not the screen state, so the file holds exactly what is stored.
      await shareTextFile('expense-backup', 'json', buildBackup(getSnapshot(), currency), t('settings.backup'));
    });

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // The whole file is checked before anything changes.
      const backup = await pickBackup();
      if (backup) setPendingRestore(backup);
    } catch (error) {
      if (error instanceof BackupError) {
        showToast(
          t(
            error.kind === 'notBackup'
              ? 'settings.notBackup'
              : error.kind === 'newer'
                ? 'settings.newerBackup'
                : 'settings.damagedBackup',
          ),
        );
      } else if (error instanceof ReadFailedError) {
        showToast(t('settings.readFailed'));
      } else {
        showToast(t('settings.readFailed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const applyRestore = (backup: Backup) => {
    try {
      // One database transaction: a failure leaves the current data as it was.
      useData.getState().restore(backup.snapshot);
      // Restoring also sets the backup's currency. Language, theme and number style are not part of a backup.
      if (backup.currency) useSettings.getState().setCurrency(backup.currency);
      const count = backup.snapshot.transactions.length;
      showToast(t('settings.restored', { count, n: f.integer(count) }));
      void refreshDailyReminder().catch(() => undefined);
    } catch {
      showToast(t('settings.damagedBackup'));
    }
  };

  const deleteAll = () => {
    useData.getState().deleteAll();
    // Like a fresh install: currency and numbers go back to defaults and onboarding shows again.
    useSettings.getState().resetForFreshStart();
    showToast(t('settings.deleted'));
  };

  const value = (text: string | number) => (
    <Txt variant="label" color="muted" numberOfLines={1} style={styles.value}>
      {text}
    </Txt>
  );

  const restoreCount = pendingRestore?.snapshot.transactions.length ?? 0;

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
            onChange={useSettings.getState().setTheme}
            options={[
              { value: 'system', label: t('themes.system') },
              { value: 'light', label: t('themes.light') },
              { value: 'dark', label: t('themes.dark') },
            ]}
          />
        </Choice>
        <ListRow
          leading={<Icon name="coins" color={colors.muted} size={22} />}
          title={t('settings.currency')}
          trailing={value(currency ?? t('settings.notSet'))}
          chevron
          onPress={() => router.push('/settings/currency')}
        />
        {/* Arabic-Indic digits are meant for the Arabic interface. */}
        {language === 'ar' ? (
          <Choice icon="tag" label={t('settings.numbers')}>
            <SegmentedControl<NumberStyle>
              value={numberStyle}
              onChange={useSettings.getState().setNumberStyle}
              options={[
                { value: 'western', label: t('settings.numbersWestern') },
                { value: 'arabic', label: t('settings.numbersArabic') },
              ]}
            />
          </Choice>
        ) : null}
      </Section>

      <Section title={t('settings.money')}>
        <ListRow
          leading={<Icon name="bankCard" color={colors.muted} size={22} />}
          title={t('settings.accounts')}
          trailing={value(f.integer(accountCount))}
          chevron
          onPress={() => router.push('/accounts')}
        />
        <ListRow
          leading={<Icon name="tag" color={colors.muted} size={22} />}
          title={t('settings.categories')}
          trailing={value(f.integer(categoryCount))}
          chevron
          onPress={() => router.push('/settings/categories')}
        />
        <ListRow
          leading={<Icon name="budgets" color={colors.muted} size={22} />}
          title={t('settings.monthlyBudget')}
          trailing={value(overallBudget != null ? f.money(overallBudget) : t('settings.notSet'))}
          chevron
          onPress={() => router.push({ pathname: '/budget', params: { overall: '1' } })}
        />
        <ListRow
          leading={<Icon name="repeat" color={colors.muted} size={22} />}
          title={t('settings.recurring')}
          trailing={value(f.integer(recurringCount))}
          chevron
          onPress={() => router.push('/settings/recurring')}
        />
      </Section>

      <Section title={t('settings.data')}>
        {native ? (
          <>
            <ToggleRow
              icon="lock"
              title={t('settings.appLock')}
              subtitle={t('settings.appLockHint')}
              value={appLock}
              disabled={busy}
              onChange={(next) => void toggleAppLock(next)}
            />
            <ToggleRow
              icon="budgets"
              title={t('settings.budgetAlerts')}
              subtitle={t('settings.budgetAlertsHint')}
              value={budgetAlerts}
              disabled={busy}
              onChange={(next) => void toggleBudgetAlerts(next)}
            />
            <ToggleRow
              icon="bell"
              title={t('settings.dailyReminder')}
              value={dailyReminder}
              disabled={busy}
              onChange={(next) => void toggleReminder(next)}
            />
            {dailyReminder ? (
              <ListRow
                leading={<Icon name="clock" color={colors.muted} size={22} />}
                title={t('settings.reminderTime')}
                trailing={
                  <Txt variant="label" weight="medium">
                    {f.digits(format.time(reminderTime))}
                  </Txt>
                }
                onPress={openTimePicker}
              />
            ) : null}
            {blocked && (budgetAlerts || dailyReminder) ? (
              <ListRow
                leading={<Icon name="bell" color={colors.warn} size={22} />}
                title={t('settings.notificationsOff')}
                subtitle={t('settings.notificationsOffSub')}
                chevron
                onPress={() =>
                  void requestOrOpenNotificationSettings().then((allowed) => {
                    setBlocked(!allowed);
                    if (allowed) void refreshDailyReminder().catch(() => undefined);
                  })
                }
              />
            ) : null}
          </>
        ) : null}
        <ListRow
          leading={<Icon name="upload" color={colors.muted} size={22} />}
          title={t('settings.backup')}
          subtitle={t('settings.backupSub')}
          chevron
          onPress={() => void backUp()}
        />
        <ListRow
          leading={<Icon name="repeat" color={colors.muted} size={22} />}
          title={t('settings.restore')}
          subtitle={t('settings.restoreSub')}
          chevron
          onPress={() => void restore()}
        />
        <ListRow
          leading={<Icon name="download" color={colors.muted} size={22} />}
          title={t('settings.export')}
          subtitle={t('settings.exportSub')}
          chevron
          onPress={transactionCount === 0 ? undefined : () => void exportCsv()}
        />
      </Section>

      <Section title={t('settings.about')}>
        <ListRow
          leading={<Icon name="trash" color={colors.warn} size={22} />}
          title={t('settings.deleteAll')}
          onPress={() => setConfirmDeleteAll(true)}
        />
      </Section>

      <ConfirmSheet
        visible={pendingRestore != null}
        title={t('settings.restoreTitle')}
        body={t('settings.restoreBody', {
          count: restoreCount,
          n: f.integer(restoreCount),
          date: pendingRestore?.exportedAt != null ? format.fullDate(pendingRestore.exportedAt) : '—',
        })}
        onClose={() => setPendingRestore(null)}
        actions={[
          {
            label: t('settings.restoreConfirm'),
            variant: 'danger',
            onPress: () => {
              if (pendingRestore) applyRestore(pendingRestore);
            },
          },
        ]}
      />

      <ConfirmSheet
        visible={confirmDeleteAll}
        title={t('settings.deleteAllTitle')}
        body={t('settings.deleteAllBody')}
        onClose={() => setConfirmDeleteAll(false)}
        actions={[{ label: t('settings.deleteAllConfirm'), variant: 'danger', onPress: deleteAll }]}
      />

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
  value: { maxWidth: 160 },
});
