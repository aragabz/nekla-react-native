import { useMemo } from 'react';

import { useSettings, type Currency, type Language, type NumberStyle } from '@/stores/settings';

/** All supported currencies use two decimal places; amounts are stored in minor units. */
export const MINOR_UNITS = 100;

export const DEFAULT_CURRENCY: Currency = 'EGP';

export const MINUS = '\u2212';
export const NBSP = '\u00a0';
/** Left-to-right isolate and its closing mark: keep an amount whole inside a right-to-left sentence. */
const LRI = '\u2066';
const PDI = '\u2069';

/** In Arabic, local labels; the others fall back to a symbol or the ISO code. */
const ARABIC_LABELS: Record<Currency, string> = {
  EGP: 'ج.م',
  SAR: 'ر.س',
  AED: 'د.إ',
  USD: '$',
  EUR: '€',
  GBP: '£',
  QAR: 'ر.ق',
  MAD: 'د.م.',
  TRY: '₺',
  INR: '₹',
  CAD: 'CAD',
  AUD: 'AUD',
  CHF: 'CHF',
};

/** Which sign an amount shows. */
export type SignDisplay =
  /** The absolute value. */
  | 'none'
  /** "−" for negative amounts only. */
  | 'negative'
  /** "+" for positive and "−" for negative amounts (income and expense rows). */
  | 'always';

export type MoneyFormat = { language: Language; numberStyle: NumberStyle; currency: Currency | null };

/** Groups an integer string with commas. */
function group(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * The one place amounts become text, as Nekla does it.
 *
 * - English: `EGP 1,234`, `−EGP 45`, `+EGP 25,000`, `EGP 12.50` (decimals only when not zero).
 * - Arabic: the currency label comes first in the left-to-right string, `ج.م 1,234`, which reads as `1,234 ج.م`
 *   inside right-to-left text. Draw `money` results left to right; use `inline` inside a sentence.
 * - Arabic-Indic digits (Arabic only) draw `١٬٢٣٤٫٥٠` and `٪`. They never affect what the keypad types.
 *
 * A non-breaking space keeps the currency label and number on one line.
 */
export function createFormatter({ language, numberStyle, currency }: MoneyFormat) {
  const arabic = language === 'ar';
  const indic = arabic && numberStyle === 'arabic';
  const code = currency ?? DEFAULT_CURRENCY;
  const label = arabic ? ARABIC_LABELS[code] : code;

  const digits = (text: string): string => {
    if (!indic) return text;
    let out = '';
    for (const char of text) {
      if (char >= '0' && char <= '9') out += String.fromCharCode(0x0660 + char.charCodeAt(0) - 48);
      else if (char === ',') out += '\u066c';
      else if (char === '.') out += '\u066b';
      else if (char === '%') out += '\u066a';
      else out += char;
    }
    return out;
  };

  const signFor = (minor: number, sign: SignDisplay): string => {
    if (sign === 'none' || minor === 0) return '';
    if (minor < 0) return MINUS;
    return sign === 'always' ? '+' : '';
  };

  /** The absolute amount without currency: `1,234`, `12.50`. */
  const number = (minor: number): string => {
    const abs = Math.abs(Math.round(minor));
    const whole = Math.floor(abs / MINOR_UNITS);
    const fraction = abs % MINOR_UNITS;
    return digits(group(String(whole)) + (fraction !== 0 ? `.${String(fraction).padStart(2, '0')}` : ''));
  };

  const money = (minor: number, sign: SignDisplay = 'negative'): string => {
    const s = signFor(Math.round(minor), sign);
    return arabic ? `${label}${NBSP}${s}${number(minor)}` : `${s}${label}${NBSP}${number(minor)}`;
  };

  return {
    language,
    /** Short currency label: the ISO code in English, the local abbreviation or symbol in Arabic. */
    label,
    /** True when digits are drawn as Arabic-Indic (the number font has no such glyphs). */
    usesArabicDigits: indic,
    /** Amount with currency, for text drawn left to right. */
    money,
    /** `money` wrapped in left-to-right isolates, safe to place inside any sentence. */
    inline: (minor: number, sign: SignDisplay = 'negative') => `${LRI}${money(minor, sign)}${PDI}`,
    number,
    /** The number with its sign but no currency: `−1,120`, `+25,000`. */
    signedNumber: (minor: number, sign: SignDisplay = 'negative') => signFor(Math.round(minor), sign) + number(minor),
    /** A whole percentage, e.g. `64%` or `٦٤٪`. */
    percent: (value: number) => digits(`${value}%`),
    /** A plain integer (counts, day numbers) in the current number style. */
    integer: (value: number) => digits(String(value)),
    /**
     * An amount being typed on the keypad (`"1234."` → `1,234.`). Keeps a trailing point and zeros so every key
     * press shows. The entry itself is always Western digits; only its display follows the number style.
     */
    entry: (entry: string) => {
      const [whole = '', fraction] = entry.split('.');
      return digits(group(whole || '0') + (fraction === undefined ? '' : `.${fraction}`));
    },
    /** Converts Western digits and separators in already formatted text to the current number style. */
    digits,
  };
}

export type Formatter = ReturnType<typeof createFormatter>;

/** The formatter for the current settings, for code outside React (alerts, files). */
export function currentFormatter(): Formatter {
  const { language, numberStyle, currency } = useSettings.getState();
  return createFormatter({ language, numberStyle, currency });
}

/** The formatter for the current settings; re-renders when the language, number style or currency changes. */
export function useFormatter(): Formatter {
  const language = useSettings((s) => s.language);
  const numberStyle = useSettings((s) => s.numberStyle);
  const currency = useSettings((s) => s.currency);
  return useMemo(() => createFormatter({ language, numberStyle, currency }), [language, numberStyle, currency]);
}

/** Plain number with a dot and two decimals (`45.00`), for files that spreadsheets read. */
export function plainAmount(minor: number): string {
  return (minor / MINOR_UNITS).toFixed(2);
}

export function toMinor(major: number): number {
  return Math.round(major * MINOR_UNITS);
}

/**
 * Whole percentages that always add up to exactly 100 (largest remainder), in the order given.
 * All zeros give all zeros.
 */
export function percentages(amounts: number[]): number[] {
  const total = amounts.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return amounts.map(() => 0);
  const exact = amounts.map((value) => (value * 100) / total);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index]++;
    left--;
  }
  return floors;
}
