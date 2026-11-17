import type { Currency } from '@/stores/settings';

/** All supported currencies use two decimal places; amounts are stored in minor units. */
export const MINOR_UNITS = 100;

/** Codes without a well-known symbol are shown as the code and a non-breaking space. */
const SYMBOLS: Record<Currency, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  EGP: 'EGP\u00a0',
  SAR: 'SAR\u00a0',
  AED: 'AED\u00a0',
  QAR: 'QAR\u00a0',
  MAD: 'MAD\u00a0',
  TRY: '₺',
  INR: '₹',
  CAD: 'CA$',
  AUD: 'A$',
  CHF: 'CHF\u00a0',
};

export const DEFAULT_CURRENCY: Currency = 'USD';

export type FormatOptions = {
  /** 'auto' hides ".00" on whole amounts; 'always' keeps two decimals. */
  decimals?: 'auto' | 'always';
  /** Prefix for positive values, used for income ("+"). */
  sign?: '+' | '';
};

/** Groups an integer string with commas, always in Western digits. */
function group(integer: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Formats a number without a currency, e.g. 12345.5 -> "12,345.50". */
export function formatNumber(minor: number, decimals: 'auto' | 'always' = 'auto'): string {
  const abs = Math.abs(Math.round(minor));
  const whole = Math.floor(abs / MINOR_UNITS);
  const fraction = abs % MINOR_UNITS;
  const showFraction = decimals === 'always' || fraction !== 0;
  return group(String(whole)) + (showFraction ? `.${String(fraction).padStart(2, '0')}` : '');
}

/**
 * Formats an amount held in minor units, e.g. 123450 -> "$1,234.50".
 * Output is the same in English and Arabic: Western digits, left-to-right.
 */
export function formatAmount(minor: number, currency: Currency | null, options: FormatOptions = {}): string {
  const { decimals = 'auto', sign = '' } = options;
  const negative = Math.round(minor) < 0;
  const prefix = negative ? '-' : sign;
  return `${prefix}${SYMBOLS[currency ?? DEFAULT_CURRENCY]}${formatNumber(minor, decimals)}`;
}

/**
 * Formats an amount while it is being typed on the keypad, e.g. "1234." -> "$1,234.".
 * Keeps a trailing decimal point and zeros so every key press is visible.
 */
export function formatEntry(entry: string, currency: Currency | null): string {
  const [whole = '', fraction] = entry.split('.');
  const decimals = fraction === undefined ? '' : `.${fraction}`;
  return `${SYMBOLS[currency ?? DEFAULT_CURRENCY]}${group(whole || '0')}${decimals}`;
}

export function toMinor(major: number): number {
  return Math.round(major * MINOR_UNITS);
}
