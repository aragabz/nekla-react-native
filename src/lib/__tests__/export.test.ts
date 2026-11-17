import type { Category, Transaction } from '@/db/types';

import { buildCsv } from '../export';

const food: Category = { id: 'c1', kind: 'expense', name: 'Food', seedKey: null, color: 'food', icon: 'food', sortOrder: 0 };
const name = (category: Category | undefined) => category?.name ?? 'Uncategorised';
const date = new Date(2026, 10, 15, 14, 30).getTime();
const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 't',
  type: 'expense',
  amount: 1250,
  categoryId: 'c1',
  note: '',
  date,
  ...overrides,
});

const lines = (transactions: Transaction[]) => buildCsv(transactions, [food], 'EGP', name).split('\r\n');

describe('buildCsv', () => {
  it('starts with a byte order mark and the header', () => {
    expect(lines([])[0]).toBe('﻿date,type,category,note,amount,currency');
  });
  it('writes one row per transaction', () => {
    expect(lines([tx({ note: 'Lunch' })])[1]).toBe('"2026-11-15 14:30",expense,"Food","Lunch",12.50,EGP');
  });
  it('escapes quotes and neutralises formulas', () => {
    expect(lines([tx({ note: '=SUM("A1")' })])[1]).toContain(`"'=SUM(""A1"")"`);
  });
  it('labels a deleted category and leaves plain income empty', () => {
    expect(lines([tx({ categoryId: null })])[1]).toContain('"Uncategorised"');
    expect(lines([tx({ type: 'income', categoryId: null })])[1]).toBe('"2026-11-15 14:30",income,,"",12.50,EGP');
  });
});
