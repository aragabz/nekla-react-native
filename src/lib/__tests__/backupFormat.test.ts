import type { Snapshot } from '@/db/types';

import { buildBackup, parseBackup } from '../backupFormat';

const snapshot: Snapshot = {
  categories: [
    { id: 'c1', kind: 'expense', name: null, seedKey: 'food', color: 'food', icon: 'food', sortOrder: 0 },
    { id: 'c2', kind: 'income', name: 'Bonus', seedKey: null, color: 'fun', icon: 'gift', sortOrder: 1 },
  ],
  transactions: [
    { id: 't2', type: 'income', amount: 500000, categoryId: 'c2', note: '', date: 2000 },
    { id: 't1', type: 'expense', amount: 1250, categoryId: 'c1', note: 'Lunch "special"', date: 1000 },
  ],
  budgets: [{ categoryId: 'c1', monthlyLimit: 30000 }],
  overallBudget: 500000,
  recurring: [
    { id: 'r1', type: 'expense', amount: 1250, categoryId: 'c1', note: '', frequency: 'weekly', startDate: 1000, runs: 1 },
  ],
};

const edit = (change: (raw: any) => void): string => {
  const raw = JSON.parse(buildBackup(snapshot, 'EGP'));
  change(raw);
  return JSON.stringify(raw);
};

describe('backup', () => {
  it('round-trips everything', () => {
    expect(parseBackup(buildBackup(snapshot, 'EGP'))).toEqual({ snapshot, currency: 'EGP' });
  });

  it.each([
    ['text that is not JSON', 'hello'],
    ['JSON from somewhere else', '{"transactions":[]}'],
    ['a newer format', edit((raw) => (raw.version = 2))],
    ['a negative amount', edit((raw) => (raw.transactions[0].amount = -5))],
    ['a fractional amount', edit((raw) => (raw.transactions[0].amount = 1.5))],
    ['an unknown type', edit((raw) => (raw.transactions[0].type = 'transfer'))],
    ['an unknown icon', edit((raw) => (raw.categories[0].icon = 'rocket'))],
    ['a duplicate id', edit((raw) => (raw.transactions[1].id = 't2'))],
    ['a missing list', edit((raw) => delete raw.categories)],
    ['a bad date', edit((raw) => (raw.transactions[0].date = 'yesterday'))],
  ])('rejects %s', (_name, json) => {
    expect(() => parseBackup(json)).toThrow('Invalid backup');
  });

  it('drops references to categories that are not in the file', () => {
    const { snapshot: parsed } = parseBackup(
      edit((raw) => {
        raw.transactions[0].categoryId = 'gone';
        raw.budgets.push({ categoryId: 'gone', monthlyLimit: 100 });
      }),
    );
    expect(parsed.transactions.find((t) => t.id === 't2')?.categoryId).toBeNull();
    expect(parsed.budgets).toEqual(snapshot.budgets);
  });

  it('ignores an unknown currency', () => {
    expect(parseBackup(edit((raw) => (raw.currency = 'XXX'))).currency).toBeNull();
  });
});
