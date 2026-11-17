import { getLocales } from 'expo-localization';
import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { ThemePreference } from '@/theme/tokens';

export type Language = 'en' | 'ar';

/** Only currencies with two decimal places: amounts are stored in hundredths. */
export const CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'EGP',
  'SAR',
  'AED',
  'QAR',
  'MAD',
  'TRY',
  'INR',
  'CAD',
  'AUD',
  'CHF',
] as const;
export type Currency = (typeof CURRENCIES)[number];

type SettingsState = {
  language: Language;
  theme: ThemePreference;
  /** null until the user picks one during onboarding. */
  currency: Currency | null;
  dailyReminder: boolean;
  /** Local time of the daily reminder. */
  reminderHour: number;
  reminderMinute: number;
  /** Notify when spending reaches 80% and 100% of a budget. */
  budgetAlerts: boolean;
  /** Ask for Face ID / fingerprint / device passcode when the app opens. */
  appLock: boolean;
  onboardingCompleted: boolean;
  setLanguage: (language: Language) => void;
  setTheme: (theme: ThemePreference) => void;
  setCurrency: (currency: Currency) => void;
  setDailyReminder: (enabled: boolean) => void;
  setReminderTime: (hour: number, minute: number) => void;
  setBudgetAlerts: (enabled: boolean) => void;
  setAppLock: (enabled: boolean) => void;
  completeOnboarding: () => void;
};

/** Synchronous storage, so settings are available on the very first render. */
const kvStorage: StateStorage = {
  getItem: (key) => Storage.getItemSync(key),
  setItem: (key, value) => Storage.setItemSync(key, value),
  removeItem: (key) => {
    Storage.removeItemSync(key);
  },
};

function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: deviceLanguage(),
      theme: 'system',
      currency: null,
      dailyReminder: false,
      reminderHour: 20,
      reminderMinute: 0,
      budgetAlerts: false,
      appLock: false,
      onboardingCompleted: false,
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      setDailyReminder: (dailyReminder) => set({ dailyReminder }),
      setReminderTime: (reminderHour, reminderMinute) => set({ reminderHour, reminderMinute }),
      setBudgetAlerts: (budgetAlerts) => set({ budgetAlerts }),
      setAppLock: (appLock) => set({ appLock }),
      completeOnboarding: () => set({ onboardingCompleted: true }),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      // Persist the values only, not the setter functions.
      partialize: (state) =>
        Object.fromEntries(Object.entries(state).filter(([, value]) => typeof value !== 'function')),
    },
  ),
);
