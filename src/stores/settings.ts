import { getLocales } from 'expo-localization';
import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { ThemePreference } from '@/theme/tokens';

export type Language = 'en' | 'ar';

/** How numbers are drawn. Arabic-Indic applies in Arabic only; the keypad always types Western digits. */
export type NumberStyle = 'western' | 'arabic';

/**
 * Only currencies with two decimal places: amounts are stored in hundredths.
 * Nekla's six come first, in its order.
 */
export const CURRENCIES = [
  'EGP',
  'SAR',
  'AED',
  'USD',
  'EUR',
  'GBP',
  'QAR',
  'MAD',
  'TRY',
  'INR',
  'CAD',
  'AUD',
  'CHF',
] as const;
export type Currency = (typeof CURRENCIES)[number];

const EURO_REGIONS = new Set([
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK',
]);

const REGION_CURRENCIES: Record<string, Currency> = {
  EG: 'EGP',
  SA: 'SAR',
  AE: 'AED',
  US: 'USD',
  GB: 'GBP',
  QA: 'QAR',
  MA: 'MAD',
  TR: 'TRY',
  IN: 'INR',
  CA: 'CAD',
  AU: 'AUD',
  CH: 'CHF',
};

/** The currency of the device's region when it is supported; EGP otherwise, as in Nekla. */
export function suggestedCurrency(region: string | null | undefined = getLocales()[0]?.regionCode): Currency {
  const code = region?.toUpperCase() ?? '';
  if (EURO_REGIONS.has(code)) return 'EUR';
  return REGION_CURRENCIES[code] ?? 'EGP';
}

type SettingsState = {
  language: Language;
  theme: ThemePreference;
  /** null until the user picks one during onboarding. */
  currency: Currency | null;
  numberStyle: NumberStyle;
  dailyReminder: boolean;
  /** Local time of the daily reminder. */
  reminderHour: number;
  reminderMinute: number;
  /** Notify when spending reaches 80% and 100% of a budget. Each category budget has its own switch too. */
  budgetAlerts: boolean;
  /** Alerts already sent, as "2026-12:overall:80" keys, so each is sent at most once a month. */
  sentAlerts: string[];
  /** Ask for Face ID / fingerprint / device passcode when the app opens. */
  appLock: boolean;
  onboardingCompleted: boolean;
  /** The account a new transaction starts on. */
  lastAccountId: string | null;
  setLanguage: (language: Language) => void;
  setTheme: (theme: ThemePreference) => void;
  setCurrency: (currency: Currency) => void;
  setNumberStyle: (style: NumberStyle) => void;
  setDailyReminder: (enabled: boolean) => void;
  setReminderTime: (hour: number, minute: number) => void;
  setBudgetAlerts: (enabled: boolean) => void;
  setSentAlerts: (keys: string[]) => void;
  setAppLock: (enabled: boolean) => void;
  setLastAccountId: (id: string | null) => void;
  completeOnboarding: () => void;
  /**
   * After "Delete all data": currency and number style go back to their defaults and onboarding shows again.
   * Language, theme, app lock, alerts, the reminder and the record of sent alerts are kept.
   */
  resetForFreshStart: () => void;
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
      numberStyle: 'western',
      dailyReminder: false,
      // 9 PM, as in the design canvas.
      reminderHour: 21,
      reminderMinute: 0,
      budgetAlerts: true,
      sentAlerts: [],
      appLock: false,
      onboardingCompleted: false,
      lastAccountId: null,
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      setNumberStyle: (numberStyle) => set({ numberStyle }),
      setDailyReminder: (dailyReminder) => set({ dailyReminder }),
      setReminderTime: (reminderHour, reminderMinute) => set({ reminderHour, reminderMinute }),
      setBudgetAlerts: (budgetAlerts) => set({ budgetAlerts }),
      setSentAlerts: (sentAlerts) => set({ sentAlerts }),
      setAppLock: (appLock) => set({ appLock }),
      setLastAccountId: (lastAccountId) => set({ lastAccountId }),
      completeOnboarding: () => set({ onboardingCompleted: true }),
      resetForFreshStart: () =>
        set({ currency: null, numberStyle: 'western', onboardingCompleted: false, lastAccountId: null }),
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
