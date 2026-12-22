type Category = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** Cardinal plural rules (CLDR) for the app's two languages, for whole numbers. */
export function pluralCategory(language: string, count: number): Category {
  const n = Math.abs(count);
  if (language.startsWith('ar')) {
    if (n === 0) return 'zero';
    if (n === 1) return 'one';
    if (n === 2) return 'two';
    const lastTwo = n % 100;
    if (lastTwo >= 3 && lastTwo <= 10) return 'few';
    if (lastTwo >= 11 && lastTwo <= 99) return 'many';
    return 'other';
  }
  return n === 1 ? 'one' : 'other';
}

function supportsArabic(): boolean {
  try {
    return typeof Intl !== 'undefined' && new Intl.PluralRules('ar').select(2) === 'two';
  } catch {
    return false;
  }
}

/**
 * Hermes on Android ships without plural rules for Arabic, so i18next would use the "other" form for every number
 * ("10 يوم" instead of "10 أيام"). Installs a minimal `Intl.PluralRules` when the built-in one is missing or wrong.
 */
export function ensurePluralRules(): void {
  if (supportsArabic()) return;
  class PluralRules {
    private readonly language: string;
    constructor(locales?: string | string[]) {
      this.language = (Array.isArray(locales) ? locales[0] : locales) ?? 'en';
    }
    select(count: number): Category {
      return pluralCategory(this.language, count);
    }
    resolvedOptions() {
      const categories: Category[] = this.language.startsWith('ar')
        ? ['zero', 'one', 'two', 'few', 'many', 'other']
        : ['one', 'other'];
      return { locale: this.language, type: 'cardinal', pluralCategories: categories };
    }
    static supportedLocalesOf(locales: string | string[]): string[] {
      return Array.isArray(locales) ? locales : [locales];
    }
  }
  const intl = (globalThis as { Intl?: Record<string, unknown> }).Intl;
  if (intl) intl.PluralRules = PluralRules;
  else (globalThis as { Intl?: Record<string, unknown> }).Intl = { PluralRules };
}
