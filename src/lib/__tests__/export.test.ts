import type { Account, Category, Transaction } from '@/db/types';

import { buildCsv } from '../export';

const food: Category = { id: 'c1', kind: 'expense', name: 'Food', seedKey: null, color: 'food', icon: 'food', sortOrder: 0 };
const cash: Account = {
  id: 'acc_cash',
  name: null,
  seedKey: 'cash',
  kind: 'cash',
  last4: null,
  openingBalance: 0,
  includeInTotal: true,
  archived: false,
  sortOrder: 0,
};
const names = {
  category: (category: Category | undefined) => category?.name ?? 'Other',
  account: (account: Account | undefined) => (account ? 'Cash' : 'Account'),
};
const date = new Date(2026, 10, 15, 14, 30).getTime();
const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 't',
  type: 'expense',
  amount: 1250,
  categoryId: 'c1',
  accountId: 'acc_cash',
  note: '',
  date,
  createdAt: date,
  recurringId: null,
  transferId: null,
  ...overrides,
});

const lines = (transactions: Transaction[]) => buildCsv(transactions, [food], [cash], 'EGP', names).split('\r\n');

describe('buildCsv', () => {
  it('starts with a byte order mark and the header', () => {
    expect(lines([])[0]).toBe('﻿date,type,category,account,note,amount,currency');
  });
  it('writes one row per transaction', () => {
    expect(lines([tx({ note: 'Lunch' })])[1]).toBe('"2026-11-15 14:30","expense","Food","Cash","Lunch",12.50,"EGP"');
  });
  it('escapes quotes and neutralises formulas', () => {
    expect(lines([tx({ note: '=SUM("A1")' })])[1]).toContain(`"'=SUM(""A1"")"`);
  });
  it('labels a deleted category and leaves plain income empty', () => {
    expect(lines([tx({ categoryId: null })])[1]).toContain('"Other"');
    expect(lines([tx({ type: 'income', categoryId: null })])[1]).toBe('"2026-11-15 14:30","income","","Cash","",12.50,"EGP"');
  });
});
