import { createFormatter, MINUS, NBSP, percentages } from '../format';

const en = createFormatter({ language: 'en', numberStyle: 'western', currency: 'EGP' });
const ar = createFormatter({ language: 'ar', numberStyle: 'western', currency: 'EGP' });
const arIndic = createFormatter({ language: 'ar', numberStyle: 'arabic', currency: 'EGP' });

describe('money', () => {
  it('puts the code first in English and hides .00', () => {
    expect(en.money(123_400)).toBe(`EGP${NBSP}1,234`);
    expect(en.money(1250)).toBe(`EGP${NBSP}12.50`);
  });
  it('signs negative amounts with a real minus, and income with a plus when asked', () => {
    expect(en.money(-4500)).toBe(`${MINUS}EGP${NBSP}45`);
    expect(en.money(2_500_000, 'always')).toBe(`+EGP${NBSP}25,000`);
    expect(en.money(-4500, 'none')).toBe(`EGP${NBSP}45`);
    expect(en.money(0, 'always')).toBe(`EGP${NBSP}0`);
  });
  it('uses the local label in Arabic, before the sign and number', () => {
    expect(ar.money(-123_400)).toBe(`ج.م${NBSP}${MINUS}1,234`);
  });
  it('draws Arabic-Indic digits only when chosen', () => {
    expect(arIndic.money(123_450)).toBe(`ج.م${NBSP}١٬٢٣٤٫٥٠`);
    expect(arIndic.percent(64)).toBe('٦٤٪');
    expect(createFormatter({ language: 'en', numberStyle: 'arabic', currency: 'EGP' }).integer(12)).toBe('12');
  });
  it('isolates inline amounts', () => {
    expect(ar.inline(100)).toBe(`\u2066ج.م${NBSP}1\u2069`);
  });
  it('falls back to EGP before a currency is chosen', () => {
    expect(createFormatter({ language: 'en', numberStyle: 'western', currency: null }).label).toBe('EGP');
  });
});

test('entry keeps what was typed', () => {
  expect(en.entry('1234.')).toBe('1,234.');
  expect(en.entry('')).toBe('0');
  expect(arIndic.entry('0.50')).toBe('٠٫٥٠');
});

describe('percentages', () => {
  it('always adds up to 100', () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([500, 300, 200])).toEqual([50, 30, 20]);
    const shares = percentages([7, 13, 29, 51, 3]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('gives zeros for nothing spent', () => {
    expect(percentages([0, 0])).toEqual([0, 0]);
  });
});
