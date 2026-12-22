import type { Category, Transaction } from '@/db/types';

import { alertKey, budgetAlerts, crossedLevel, unsentAlerts } from '../budgetAlerts';

describe('crossedLevel', () => {
  it('reports nothing below 80%', () => {
    expect(crossedLevel(0, 7999, 10000)).toBeNull();
  });
  it('reports 80% once', () => {
    expect(crossedLevel(7000, 8000, 10000)).toBe(0.8);
    expect(crossedLevel(8000, 9000, 10000)).toBeNull();
  });
  it('reports 100% even when 80% is crossed in the same step', () => {
    expect(crossedLevel(0, 10000, 10000)).toBe(1);
  });
  it('reports nothing when spending goes down or the limit is zero', () => {
    expect(crossedLevel(12000, 9000, 10000)).toBeNull();
    expect(crossedLevel(0, 100, 0)).toBeNull();
  });
});

describe('budgetAlerts', () => {
  const now = new Date(2026, 10, 16, 12).getTime();
  const food: Category = { id: 'food', kind: 'expense', name: 'Food', seedKey: null, color: 'food', icon: 'food', sortOrder: 0 };
  const tx = (id: string, amount: number, date = now, categoryId: string | null = 'food'): Transaction => ({
    id,
    type: 'expense',
    amount,
    categoryId,
    accountId: 'acc_cash',
    note: '',
    date,
    createdAt: date,
    recurringId: null,
    transferId: null,
  });
  const state = {
    budgets: [{ categoryId: 'food', monthlyLimit: 10000, alertsOn: true }],
    overallBudget: 50000,
    categories: [food],
  };

  it('lists the category budget that was just reached', () => {
    const before = [tx('a', 7000)];
    const alerts = budgetAlerts(before, [...before, tx('b', 3000)], state, now);
    expect(alerts).toEqual([{ category: food, level: 1, spent: 10000, limit: 10000 }]);
  });
  it('lists the overall budget separately', () => {
    const alerts = budgetAlerts([], [tx('a', 40000, now, null)], state, now);
    expect(alerts).toEqual([{ category: null, level: 0.8, spent: 40000, limit: 50000 }]);
  });
  it('ignores spending in other months', () => {
    const lastMonth = new Date(2026, 9, 20).getTime();
    expect(budgetAlerts([], [tx('a', 60000, lastMonth)], state, now)).toEqual([]);
  });
  it('skips a category budget with alerts off', () => {
    const quiet = { ...state, budgets: [{ categoryId: 'food', monthlyLimit: 10000, alertsOn: false }] };
    expect(budgetAlerts([], [tx('a', 10000)], quiet, now)).toEqual([]);
  });
});

describe('unsentAlerts', () => {
  const now = new Date(2026, 10, 16, 12).getTime();
  const alert = { category: null, level: 0.8 as const, spent: 8000, limit: 10000 };

  it('sends each level once a month', () => {
    const first = unsentAlerts([alert], [], now);
    expect(first.toSend).toEqual([alert]);
    expect(unsentAlerts([alert], first.record, now).toSend).toEqual([]);
  });
  it('forgets other months', () => {
    const lastMonth = new Date(2026, 9, 20).getTime();
    const { toSend, record } = unsentAlerts([alert], [alertKey(alert, lastMonth)], now);
    expect(toSend).toEqual([alert]);
    expect(record).toEqual([alertKey(alert, now)]);
  });
});
