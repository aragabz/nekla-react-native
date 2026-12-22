import type { Snapshot } from '@/db/types';

import { BackupError, buildBackup, parseBackup } from '../backupFormat';

const EXPORTED = Date.UTC(2026, 11, 1, 10);

const snapshot: Snapshot = {
  accounts: [
    {
      id: 'acc_cash',
      name: null,
      seedKey: 'cash',
      kind: 'cash',
      last4: null,
      openingBalance: 10000,
      includeInTotal: true,
      sortOrder: 0,
      archived: false,
    },
    {
      id: 'a2',
      name: 'Savings',
      seedKey: null,
      kind: 'bank',
      last4: '0123',
      openingBalance: -500,
      includeInTotal: false,
      sortOrder: 1,
      archived: false,
    },
  ],
  categories: [
    { id: 'c1', kind: 'expense', name: null, seedKey: 'food', color: 'food', icon: 'food', sortOrder: 0 },
    { id: 'c3', kind: 'expense', name: null, seedKey: 'bills', color: 'bills', icon: 'bills', sortOrder: 1 },
    { id: 'c2', kind: 'income', name: 'Bonus', seedKey: null, color: 'entertainment', icon: 'gift', sortOrder: 2 },
  ],
  transactions: [
    {
      id: 'fee',
      type: 'expense',
      amount: 500,
      categoryId: 'c3',
      accountId: 'acc_cash',
      note: '',
      date: 3000,
      createdAt: 3000,
      recurringId: null,
      transferId: 'tr1',
    },
    {
      id: 't2',
      type: 'income',
      amount: 500000,
      categoryId: 'c2',
      accountId: 'a2',
      note: '',
      date: 2000,
      createdAt: 2000,
      recurringId: null,
      transferId: null,
    },
    {
      id: 't1',
      type: 'expense',
      amount: 1250,
      categoryId: 'c1',
      accountId: 'acc_cash',
      note: 'Lunch "special"',
      date: 1000,
      createdAt: 1000,
      recurringId: 'r1',
      transferId: null,
    },
  ],
  transfers: [{ id: 'tr1', fromAccountId: 'acc_cash', toAccountId: 'a2', amount: 20000, fee: 500, note: '', date: 3000 }],
  budgets: [{ categoryId: 'c1', monthlyLimit: 30000, alertsOn: false }],
  overallBudget: 500000,
  recurring: [
    {
      id: 'r1',
      type: 'expense',
      amount: 1250,
      categoryId: 'c1',
      accountId: 'acc_cash',
      note: '',
      frequency: 'weekly',
      startDate: 1000,
      runs: 1,
    },
  ],
};

const edit = (change: (raw: any) => void): string => {
  const raw = JSON.parse(buildBackup(snapshot, 'EGP', EXPORTED));
  change(raw);
  return JSON.stringify(raw);
};

const kindOf = (json: string): string | null => {
  try {
    parseBackup(json);
    return null;
  } catch (error) {
    return error instanceof BackupError ? error.kind : 'other';
  }
};

describe('backup', () => {
  it('round-trips everything', () => {
    expect(parseBackup(buildBackup(snapshot, 'EGP', EXPORTED))).toEqual({
      snapshot,
      currency: 'EGP',
      exportedAt: EXPORTED,
    });
  });

  it('tells a file from another app apart from a damaged backup', () => {
    expect(kindOf('hello')).toBe('notBackup');
    expect(kindOf('{"transactions":[]}')).toBe('notBackup');
    expect(kindOf(edit((raw) => (raw.version = 99)))).toBe('newer');
  });

  it.each([
    ['a negative amount', edit((raw) => (raw.transactions[1].amount = -5))],
    ['a fractional amount', edit((raw) => (raw.transactions[1].amount = 1.5))],
    ['a quoted amount', edit((raw) => (raw.transactions[1].amount = '15'))],
    ['an unknown type', edit((raw) => (raw.transactions[1].type = 'transfer'))],
    ['an unknown icon', edit((raw) => (raw.categories[0].icon = 'rocket'))],
    ['a duplicate id', edit((raw) => (raw.transactions[2].id = 't2'))],
    ['a missing list', edit((raw) => delete raw.categories)],
    ['a bad date', edit((raw) => (raw.transactions[1].date = 'yesterday'))],
    ['an unknown account', edit((raw) => (raw.transactions[1].accountId = 'gone'))],
    ['last 4 digits on cash', edit((raw) => (raw.accounts[0].last4 = '1234'))],
    ['a transfer to the same account', edit((raw) => (raw.transfers[0].toAccountId = 'acc_cash'))],
    ['two fees for one transfer', edit((raw) => (raw.transactions[2].transferId = 'tr1'))],
    ['no active account', edit((raw) => raw.accounts.forEach((a: any) => (a.archived = true)))],
  ])('rejects %s as damaged', (_name, json) => {
    expect(kindOf(json)).toBe('damaged');
  });

  it('drops references to categories that are not in the file', () => {
    const { snapshot: parsed } = parseBackup(
      edit((raw) => {
        raw.transactions[1].categoryId = 'gone';
        raw.budgets.push({ categoryId: 'gone', monthlyLimit: 100 });
      }),
    );
    expect(parsed.transactions.find((t) => t.id === 't2')?.categoryId).toBeNull();
    expect(parsed.budgets).toEqual(snapshot.budgets);
  });

  it('ignores an unknown currency', () => {
    expect(parseBackup(edit((raw) => (raw.currency = 'XXX'))).currency).toBeNull();
  });

  it('reads version 1 files: starter accounts, everything in Cash, old names renamed', () => {
    const v1 = JSON.stringify({
      app: 'personal-expense-manager',
      version: 1,
      currency: 'USD',
      categories: [{ id: 'c1', kind: 'expense', name: null, seedKey: 'fun', color: 'fun', icon: 'fun', sortOrder: 0 }],
      transactions: [{ id: 't1', type: 'expense', amount: 100, categoryId: 'c1', note: '', date: 5 }],
      budgets: [{ categoryId: 'c1', monthlyLimit: 1000 }],
      overallBudget: null,
      recurring: [],
    });
    const { snapshot: parsed, currency } = parseBackup(v1);
    expect(currency).toBe('USD');
    expect(parsed.accounts.map((a) => a.id)).toEqual(['acc_cash', 'acc_bank', 'acc_instapay', 'acc_wallet']);
    expect(parsed.transactions[0]).toMatchObject({ accountId: 'acc_cash', createdAt: 5, transferId: null });
    expect(parsed.categories[0]).toMatchObject({ seedKey: 'entertainment', color: 'entertainment', icon: 'entertainment' });
    expect(parsed.budgets).toEqual([{ categoryId: 'c1', monthlyLimit: 1000, alertsOn: true }]);
    expect(parsed.transfers).toEqual([]);
  });
});
