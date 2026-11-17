import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { useSettings } from '@/stores/settings';

const REMINDER_ID = 'daily-reminder';
const CHANNEL_ID = 'reminders';
const ALERTS_CHANNEL_ID = 'budget-alerts';

const supported = Platform.OS !== 'web';

function isGranted(status: Notifications.NotificationPermissionsStatus): boolean {
  return status.granted || status.ios?.status === IosAuthorizationStatus.PROVISIONAL;
}

async function ensureChannel(id: string, name: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(id, { name, importance: AndroidImportance.DEFAULT });
}

/** Schedules the reminder at the time chosen in Settings. */
async function schedule(): Promise<void> {
  const { reminderHour, reminderMinute } = useSettings.getState();
  await ensureChannel(CHANNEL_ID, i18n.t('settings.dailyReminder'));
  // Scheduling with the same identifier replaces the previous reminder.
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: i18n.t('settings.reminderTitle'), body: i18n.t('settings.reminderBody') },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: reminderHour,
      minute: reminderMinute,
      channelId: CHANNEL_ID,
    },
  });
}

/** Asks for notification permission if needed. Returns false when it is denied. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  let status = await Notifications.getPermissionsAsync();
  if (!isGranted(status) && status.canAskAgain) status = await Notifications.requestPermissionsAsync();
  return isGranted(status);
}

/** Asks for permission if needed and schedules the reminder. Returns false when permission is denied. */
export async function enableDailyReminder(): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await schedule();
  return true;
}

/** Call after the reminder time changes. Does nothing while the reminder is off. */
export async function rescheduleDailyReminder(): Promise<void> {
  if (!supported || !useSettings.getState().dailyReminder) return;
  await schedule();
}

/** Shows a notification straight away. Does nothing without permission. */
export async function notifyNow(title: string, body: string): Promise<void> {
  if (!supported) return;
  if (!isGranted(await Notifications.getPermissionsAsync())) return;
  await ensureChannel(ALERTS_CHANNEL_ID, i18n.t('settings.budgetAlerts'));
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: Platform.OS === 'android' ? { channelId: ALERTS_CHANNEL_ID } : null,
  });
}

export async function disableDailyReminder(): Promise<void> {
  if (!supported) return;
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
}

/**
 * Call once at startup. Shows reminders while the app is open, and re-creates the
 * reminder so its text follows the current language. Turns the notification settings
 * off if the user has since revoked the permission.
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
  const { dailyReminder, budgetAlerts } = useSettings.getState();
  if (!dailyReminder && !budgetAlerts) return;
  void (async () => {
    try {
      if (!isGranted(await Notifications.getPermissionsAsync())) {
        useSettings.getState().setDailyReminder(false);
        useSettings.getState().setBudgetAlerts(false);
      } else if (dailyReminder) {
        await schedule();
      }
    } catch {
      // Leave the existing schedule as it is; the user can toggle the reminder in Settings.
    }
  })();
}
