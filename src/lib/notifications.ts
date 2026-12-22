import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility, IosAuthorizationStatus } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import i18n from '@/i18n';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';

import { isSameDay } from './dates';

const REMINDER_PREFIX = 'daily-reminder-';
/** Reminders are scheduled this many days ahead and topped up whenever the app opens or data changes. */
const REMINDER_DAYS = 14;
const REMINDER_CHANNEL = 'reminders';
const ALERTS_CHANNEL = 'budget-alerts';

const supported = Platform.OS !== 'web';

/** Where tapping a notification goes, read by the root layout. */
export type NotificationLink = '/budgets' | '/add';

function isGranted(status: Notifications.NotificationPermissionsStatus): boolean {
  return status.granted || status.ios?.status === IosAuthorizationStatus.PROVISIONAL;
}

/**
 * Two channels, each silenced separately in system settings; their names follow the app language.
 * Notifications are private: the lock screen shows only that there is one, never the amounts.
 */
async function ensureChannel(id: string, name: string, description: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(id, {
    name,
    description,
    importance: AndroidImportance.DEFAULT,
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
}

/** True when the user already entered a transaction today. Repeats added by the app do not count. */
function loggedToday(now: number): boolean {
  return useData
    .getState()
    .transactions.some((t) => t.recurringId == null && t.transferId == null && isSameDay(t.createdAt, now));
}

/**
 * Schedules one reminder per day for the next two weeks at the chosen time. Today's is left out when the user
 * already logged something today. Separate dated reminders keep the wall-clock time across daylight saving.
 */
async function scheduleReminders(now: number = Date.now()): Promise<void> {
  const { reminderHour, reminderMinute } = useSettings.getState();
  await ensureChannel(REMINDER_CHANNEL, i18n.t('settings.dailyReminder'), i18n.t('notifications.reminderChannel'));
  await cancelReminders();
  const skipToday = loggedToday(now);
  for (let day = 0; day < REMINDER_DAYS; day++) {
    const at = new Date(now);
    at.setDate(at.getDate() + day);
    at.setHours(reminderHour, reminderMinute, 0, 0);
    if (at.getTime() <= now || (day === 0 && skipToday)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${REMINDER_PREFIX}${day}`,
      content: {
        title: i18n.t('notifications.reminderTitle'),
        body: i18n.t('notifications.reminderBody'),
        data: { link: '/add' satisfies NotificationLink },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REMINDER_CHANNEL },
    });
  }
}

async function cancelReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.identifier.startsWith(REMINDER_PREFIX))
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
  // The reminder of earlier versions repeated daily under this identifier.
  await Notifications.cancelScheduledNotificationAsync('daily-reminder');
}

/** Asks for notification permission if needed. Returns false when it is denied. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  let status = await Notifications.getPermissionsAsync();
  if (!isGranted(status) && status.canAskAgain) status = await Notifications.requestPermissionsAsync();
  return isGranted(status);
}

/** True when the app may post notifications. */
export async function notificationsAllowed(): Promise<boolean> {
  if (!supported) return false;
  return isGranted(await Notifications.getPermissionsAsync());
}

/**
 * Asks again when the system still allows it; otherwise opens the app's settings page, where the user can turn
 * notifications back on.
 */
export async function requestOrOpenNotificationSettings(): Promise<boolean> {
  const status = await Notifications.getPermissionsAsync();
  if (status.canAskAgain) return isGranted(await Notifications.requestPermissionsAsync());
  await Linking.openSettings();
  return false;
}

/** Asks for permission if needed and schedules the reminder. Returns false when permission is denied. */
export async function enableDailyReminder(): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await scheduleReminders();
  return true;
}

/** Call after the reminder time changes, or after a transaction is added. Does nothing while the reminder is off. */
export async function refreshDailyReminder(): Promise<void> {
  if (!supported || !useSettings.getState().dailyReminder) return;
  if (!(await notificationsAllowed())) return;
  await scheduleReminders();
}

export async function disableDailyReminder(): Promise<void> {
  if (!supported) return;
  await cancelReminders();
}

/**
 * Shows a budget alert straight away. One notification per budget: the 100% alert replaces the 80% one.
 * Does nothing without permission.
 */
export async function notifyBudget(budgetId: string, title: string, body: string, progress: number): Promise<void> {
  if (!(await notificationsAllowed())) return;
  await ensureChannel(ALERTS_CHANNEL, i18n.t('settings.budgetAlerts'), i18n.t('notifications.alertsChannel'));
  await Notifications.scheduleNotificationAsync({
    identifier: `budget-${budgetId}`,
    content: {
      title,
      body,
      data: { link: '/budgets' satisfies NotificationLink, progress: Math.min(1, progress) },
    },
    trigger: Platform.OS === 'android' ? { channelId: ALERTS_CHANNEL } : null,
  });
}

/** The screen a tapped notification asks for, if any. */
export function notificationLink(response: Notifications.NotificationResponse | null): NotificationLink | null {
  const link = response?.notification.request.content.data?.link;
  return link === '/budgets' || link === '/add' ? link : null;
}

/**
 * Call once at startup. Shows notifications while the app is open, and re-creates the reminders so their text
 * follows the current language and today's is dropped once something is logged.
 */
export function initNotifications(): void {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  void refreshDailyReminder().catch(() => undefined);
}

/**
 * Calls `open` with the screen a tapped notification asks for: once for the tap that launched the app, and again
 * for every tap while it runs. Returns the unsubscribe function.
 */
export function listenForNotificationTaps(open: (link: NotificationLink) => void): () => void {
  if (!supported) return () => undefined;
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (response?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const link = notificationLink(response);
    // Cleared so the same tap does not open the screen again on the next launch.
    Notifications.clearLastNotificationResponse();
    if (link) open(link);
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
