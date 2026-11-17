import { formatAmount, formatEntry, formatNumber } from '../format';

describe('formatAmount', () => {
  it('groups thousands and hides .00 by default', () => {
    expect(formatAmount(123400000, 'USD')).toBe('$1,234,000');
    expect(formatAmount(123450, 'USD')).toBe('$1,234.50');
  });
  it('keeps decimals when asked', () => {
    expect(formatAmount(500, 'EUR', { decimals: 'always' })).toBe('€5.00');
  });
  it('joins a currency code with a non-breaking space', () => {
    expect(formatAmount(5025, 'EGP')).toBe('EGP 50.25');
  });
  it('marks negative and income amounts', () => {
    expect(formatAmount(-150, 'USD')).toBe('-$1.50');
    expect(formatAmount(150, 'USD', { sign: '+' })).toBe('+$1.50');
  });
  it('falls back to dollars before a currency is chosen', () => {
    expect(formatAmount(100, null)).toBe('$1');
  });
});

test('formatNumber has no currency', () => {
  expect(formatNumber(1234550)).toBe('12,345.50');
});

test('formatEntry keeps what was typed', () => {
  expect(formatEntry('1234.', 'USD')).toBe('$1,234.');
  expect(formatEntry('', 'USD')).toBe('$0');
  expect(formatEntry('0.50', 'GBP')).toBe('£0.50');
});
