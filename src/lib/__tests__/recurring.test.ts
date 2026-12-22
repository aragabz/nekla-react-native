import type { Recurring } from '@/db/types';

import { dueOccurrences, nextOccurrence, occurrenceDate } from '../recurring';

const at = (year: number, month: number, day: number, hour = 9) => new Date(year, month - 1, day, hour).getTime();

function rule(overrides: Partial<Recurring>): Recurring {
  return {
    id: 'r',
    type: 'expense',
    amount: 1000,
    categoryId: null,
    accountId: 'acc_cash',
    note: '',
    frequency: 'monthly',
    startDate: at(2026, 1, 31),
    runs: 1,
    ...overrides,
  };
}

describe('occurrenceDate', () => {
  it('steps weekly by seven days and keeps the time', () => {
    expect(occurrenceDate(at(2026, 11, 16), 'weekly', 2)).toBe(at(2026, 11, 30));
  });
  it('uses the last day of a shorter month, then returns to the start day', () => {
    const start = at(2026, 1, 31);
    expect(occurrenceDate(start, 'monthly', 1)).toBe(at(2026, 2, 28));
    expect(occurrenceDate(start, 'monthly', 2)).toBe(at(2026, 3, 31));
    expect(occurrenceDate(start, 'monthly', 12)).toBe(at(2027, 1, 31));
  });
  it('handles 29 February yearly', () => {
    const start = at(2028, 2, 29);
    expect(occurrenceDate(start, 'yearly', 1)).toBe(at(2029, 2, 28));
    expect(occurrenceDate(start, 'yearly', 4)).toBe(at(2032, 2, 29));
  });
});

describe('dueOccurrences', () => {
  it('is empty before the next date', () => {
    expect(dueOccurrences(rule({}), at(2026, 2, 27))).toEqual([]);
  });
  it('catches up on every missed occurrence, oldest first', () => {
    expect(dueOccurrences(rule({}), at(2026, 4, 30, 10))).toEqual([at(2026, 2, 28), at(2026, 3, 31), at(2026, 4, 30)]);
  });
  it('continues from the run counter', () => {
    const r = rule({ runs: 3 });
    expect(nextOccurrence(r)).toBe(at(2026, 4, 30));
    expect(dueOccurrences(r, at(2026, 4, 30))).toEqual([at(2026, 4, 30)]);
  });
});
