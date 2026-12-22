import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { LockGate } from '@/components/LockGate';
import { showToast, ToastHost } from '@/components/Toast';
import i18n, { initI18n } from '@/i18n';
import { notifyBudgetChanges } from '@/lib/alerts';
import { createFormatter } from '@/lib/format';
import { initNotifications, listenForNotificationTaps, refreshDailyReminder } from '@/lib/notifications';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { fontAssets } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync();
initI18n();
initNotifications();
useData.getState().load();

/**
 * Adds the repeating transactions that have come due, says how many, and reports any budget they pushed over.
 * The toast waits for the first screen when this runs at startup.
 */
function runRecurring(): void {
  const before = useData.getState().transactions;
  const added = useData.getState().runRecurring();
  if (added === 0) return;
  notifyBudgetChanges(before);
  // Logging today (even by a repeat) drops today's reminder.
  void refreshDailyReminder().catch(() => undefined);
  const { language, numberStyle, currency } = useSettings.getState();
  const f = createFormatter({ language, numberStyle, currency });
  showToast(i18n.t('recurring.added', { count: added, n: f.integer(added) }));
}
runRecurring();

function RootStack() {
  const { colors, isDark } = useTheme();
  const onboarded = useSettings((s) => s.onboardingCompleted);
  const router = useRouter();

  // A budget alert opens Budgets; the daily reminder opens Add.
  useEffect(() => {
    if (!onboarded) return;
    return listenForNotificationTaps((link) => router.navigate(link));
  }, [onboarded, router]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          // The native stack owns the status bar on iOS, so the in-app theme is applied here too.
          statusBarStyle: isDark ? 'light' : 'dark',
        }}>
        {/* Onboarding is shown once; finishing it swaps to the main app. */}
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={onboarded} redirectTo="/onboarding">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="transfer" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="transaction/[id]" />
          <Stack.Screen name="accounts/index" />
          <Stack.Screen name="accounts/edit" />
          <Stack.Screen name="budget" />
          <Stack.Screen name="year" />
          {/* Listed here so "Delete all data" (which restarts onboarding) also closes Settings. */}
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/currency" />
          <Stack.Screen name="settings/categories" />
          <Stack.Screen name="settings/category" />
          <Stack.Screen name="settings/recurring" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const ready = fontsLoaded || fontError != null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // The app can stay open for days, so repeats are also checked each time it comes to the front.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') runRecurring();
    });
    return () => subscription.remove();
  }, []);

  if (!ready) return null;

  return (
    <ThemeProvider>
      <LockGate>
        <RootStack />
      </LockGate>
      <ToastHost />
    </ThemeProvider>
  );
}
