import { reloadAppAsync } from 'expo';
import { Storage } from 'expo-sqlite/kv-store';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';

import { useSettings, type Language } from '@/stores/settings';

import ar from './locales/ar.json';
import en from './locales/en.json';
import { ensurePluralRules } from './pluralRules';

export const resources = { en: { translation: en }, ar: { translation: ar } } as const;

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}

const RELOAD_GUARD_KEY = 'rtl-reload-attempted';

export function isRtlLanguage(language: Language): boolean {
  return language === 'ar';
}

/**
 * Tells React Native which layout direction the language needs.
 * Returns true when the running app is still laid out in the other direction,
 * which only a reload can fix.
 */
function applyDirection(language: Language): boolean {
  const rtl = isRtlLanguage(language);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return I18nManager.isRTL !== rtl;
}

/**
 * Reloads once per target direction. The guard stops a reload loop on hosts
 * that ignore forceRTL (for example Expo Go).
 */
async function reloadForDirection(language: Language): Promise<void> {
  const target = isRtlLanguage(language) ? 'rtl' : 'ltr';
  if (Storage.getItemSync(RELOAD_GUARD_KEY) === target) return;
  Storage.setItemSync(RELOAD_GUARD_KEY, target);
  await reloadAppAsync('Layout direction changed');
}

/** Call once at startup, before the first render. */
export function initI18n(): void {
  const language = useSettings.getState().language;
  ensurePluralRules();
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources,
      lng: language,
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
    });
  }
  if (applyDirection(language)) {
    void reloadForDirection(language);
  } else {
    Storage.removeItemSync(RELOAD_GUARD_KEY);
  }
}

/** Switches language, persists it, and reloads the app when the direction flips. */
export async function changeLanguage(language: Language): Promise<void> {
  useSettings.getState().setLanguage(language);
  await i18n.changeLanguage(language);
  if (applyDirection(language)) {
    Storage.removeItemSync(RELOAD_GUARD_KEY);
    await reloadForDirection(language);
  }
}

export default i18n;
