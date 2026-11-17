import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { LockGate } from '@/components/LockGate';
import { initI18n } from '@/i18n';
import { notifyBudgetChanges } from '@/lib/alerts';
import { initNotifications } from '@/lib/notifications';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';
import { fontAssets } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync();
initI18n();
initNotifications();
useData.getState().load();

/** Adds the repeating transactions that have come due, and reports any budget they pushed over. */
function runRecurring(): void {
  const before = useData.getState().transactions;
  if (useData.getState().runRecurring() > 0) notifyBudgetChanges(before);
}
runRecurring();

function RootStack() {
  const { colors, isDark } = useTheme();
  const onboarded = useSettings((s) => s.onboardingCompleted);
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
    </ThemeProvider>
  );
}
