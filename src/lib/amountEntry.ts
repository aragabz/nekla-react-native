import { MINOR_UNITS } from './format';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'delete';

/** Transaction amounts: 7 whole digits, as on the keypad. */
export const AMOUNT_WHOLE_DIGITS = 7;
/** Budget limits go up to 10 whole digits. */
export const BUDGET_WHOLE_DIGITS = 10;
const MAX_FRACTION_DIGITS = 2;

/**
 * An amount being typed is held as a plain string such as "", "12", "12." or "12.5".
 * Returns the string after one key press; presses that would make it invalid are ignored.
 */
export function pressKey(entry: string, key: KeypadKey, maxWhole: number = AMOUNT_WHOLE_DIGITS): string {
  if (key === 'delete') return entry.slice(0, -1);
  if (key === '.') {
    if (entry.includes('.')) return entry;
    return entry === '' ? '0.' : `${entry}.`;
  }
  const [whole = '', fraction] = entry.split('.');
  if (fraction !== undefined) {
    return fraction.length >= MAX_FRACTION_DIGITS ? entry : entry + key;
  }
  if (whole === '0') return key;
  if (whole.length >= maxWhole) return entry;
  return entry + key;
}

export function entryToMinor(entry: string): number {
  const negative = entry.startsWith('-');
  const [whole = '', fraction = ''] = (negative ? entry.slice(1) : entry).split('.');
  const minor = Number(whole || '0') * MINOR_UNITS + Number(fraction.padEnd(MAX_FRACTION_DIGITS, '0'));
  return negative ? -minor : minor;
}

/** 1250 -> "12.5", 1200 -> "12", 0 -> "", -500 -> "-5". */
export function minorToEntry(minor: number): string {
  if (minor === 0) return '';
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / MINOR_UNITS);
  const fraction = abs % MINOR_UNITS;
  if (fraction === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${String(fraction).padStart(MAX_FRACTION_DIGITS, '0')}`.replace(/0$/, '');
}

/**
 * Cleans what a keyboard sends into an amount entry: Arabic-Indic and Persian digits become Western, `٫` and `,`
 * are the decimal point, other characters are dropped, and the keypad's limits apply. A leading minus is kept only
 * when `allowNegative` is set (an overdrawn account balance).
 */
export function sanitizeEntry(
  text: string,
  { allowNegative = false, maxWhole = AMOUNT_WHOLE_DIGITS }: { allowNegative?: boolean; maxWhole?: number } = {},
): string {
  let normalized = '';
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) normalized += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) normalized += String(code - 0x06f0);
    else if (char === '\u066b' || char === ',' || char === '.') normalized += '.';
    else if (char === '-' || char === '\u2212') normalized += '-';
    else if (char >= '0' && char <= '9') normalized += char;
  }
  const negative = allowNegative && normalized.startsWith('-');
  let entry = '';
  for (const char of normalized.replace(/-/g, '')) {
    entry = pressKey(entry, char as KeypadKey, maxWhole);
  }
  return negative ? `-${entry}` : entry;
}

/** Only the digits of `text`, with Arabic-Indic and Persian digits made Western (for "last 4 digits"). */
export function digitsOnly(text: string): string {
  let out = '';
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) out += String(code - 0x06f0);
    else if (char >= '0' && char <= '9') out += char;
  }
  return out;
}
