import { MINOR_UNITS } from './format';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'delete';

const MAX_WHOLE_DIGITS = 7;
const MAX_FRACTION_DIGITS = 2;

/**
 * An amount being typed is held as a plain string such as "", "12", "12." or "12.5".
 * Returns the string after one key press; presses that would make it invalid are ignored.
 */
export function pressKey(entry: string, key: KeypadKey): string {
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
  if (whole.length >= MAX_WHOLE_DIGITS) return entry;
  return entry + key;
}

export function entryToMinor(entry: string): number {
  const [whole = '', fraction = ''] = entry.split('.');
  return Number(whole || '0') * MINOR_UNITS + Number(fraction.padEnd(MAX_FRACTION_DIGITS, '0'));
}

/** 1250 -> "12.5", 1200 -> "12", 0 -> "". */
export function minorToEntry(minor: number): string {
  if (minor <= 0) return '';
  const whole = Math.floor(minor / MINOR_UNITS);
  const fraction = minor % MINOR_UNITS;
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(MAX_FRACTION_DIGITS, '0')}`.replace(/0$/, '');
}
