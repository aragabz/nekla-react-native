import type { Category, Transaction } from '@/db/types';
import type { Currency } from '@/stores/settings';

import { DEFAULT_CURRENCY, MINOR_UNITS } from './format';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local time as "2026-11-15 14:30", which spreadsheets read as a date. */
function timestamp(value: number): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function cell(value: string): string {
  // A leading =, +, - or @ would be run as a formula by spreadsheet apps; the quote makes it plain text.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsv(
  transactions: Transaction[],
  categories: Category[],
  currency: Currency | null,
  categoryName: (category: Category | undefined) => string,
): string {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const code = currency ?? DEFAULT_CURRENCY;
  const rows = transactions.map((t) =>
    [
      cell(timestamp(t.date)),
      t.type,
      // Income without a category has no "Uncategorised" label; the column is left empty.
      t.type === 'expense' || t.categoryId ? cell(categoryName(t.categoryId ? byId.get(t.categoryId) : undefined)) : '',
      cell(t.note),
      (t.amount / MINOR_UNITS).toFixed(2),
      code,
    ].join(','),
  );
  // The byte order mark makes Excel read the file as UTF-8, which Arabic text needs.
  return `﻿${['date,type,category,note,amount,currency', ...rows].join('\r\n')}\r\n`;
}
