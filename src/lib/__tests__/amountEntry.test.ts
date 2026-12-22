import { digitsOnly, entryToMinor, minorToEntry, pressKey, sanitizeEntry, type KeypadKey } from '../amountEntry';

function type(keys: string): string {
  return keys.split('').reduce((entry, key) => pressKey(entry, (key === '<' ? 'delete' : key) as KeypadKey), '');
}

describe('pressKey', () => {
  it('builds an amount with two decimals at most', () => {
    expect(type('12.345')).toBe('12.34');
  });
  it('starts a bare decimal point with a zero', () => {
    expect(type('.5')).toBe('0.5');
  });
  it('ignores a second decimal point', () => {
    expect(type('1.2.3')).toBe('1.23');
  });
  it('replaces a leading zero', () => {
    expect(type('05')).toBe('5');
  });
  it('stops at seven whole digits', () => {
    expect(type('123456789')).toBe('1234567');
  });
  it('deletes the last key', () => {
    expect(type('12.<<')).toBe('1');
  });
});

describe('entryToMinor / minorToEntry', () => {
  it.each([
    ['', 0],
    ['12', 1200],
    ['12.', 1200],
    ['12.5', 1250],
    ['0.05', 5],
  ])('%p is %p minor units', (entry, minor) => {
    expect(entryToMinor(entry)).toBe(minor);
  });
  it.each([
    [0, ''],
    [1200, '12'],
    [1250, '12.5'],
    [1205, '12.05'],
  ])('%p becomes %p', (minor, entry) => {
    expect(minorToEntry(minor)).toBe(entry);
    expect(entryToMinor(minorToEntry(minor))).toBe(minor);
  });
});

describe('signed and typed entries', () => {
  it('reads a leading minus', () => {
    expect(entryToMinor('-12.5')).toBe(-1250);
    expect(minorToEntry(-1250)).toBe('-12.5');
  });
  it('sanitizes typed text, with a minus only when allowed', () => {
    expect(sanitizeEntry('-١٢٣٫٥', { allowNegative: true })).toBe('-123.5');
    expect(sanitizeEntry('-50')).toBe('50');
  });
  it('keeps only digits for the last 4 digits', () => {
    expect(digitsOnly('٠١ 2-3')).toBe('0123');
  });
});
