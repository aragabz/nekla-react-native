import type { Account, Category, Transaction } from '@/db/types';
import type { Currency } from '@/stores/settings';

import { DEFAULT_CURRENCY, plainAmount } from './format';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local time as "2026-11-15 14:30", which spreadsheets read as a date. */
function timestamp(value: number): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function cell(value: string): string {
  // A leading =, +, -, @, tab or carriage return would be run as a formula by spreadsheet apps.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

type Names = {
  category: (category: Category | undefined) => string;
  account: (account: Account | undefined) => string;
};

/**
 * Transactions as CSV, newest first: date, type, category, account, note, amount, currency.
 * UTF-8 with a byte-order mark and CRLF line ends. Every text cell is quoted. Names are in the app's language;
 * expenses with no category say "Other", income with no category has an empty cell. Amounts are plain numbers.
 */
export function buildCsv(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  currency: Currency | null,
  names: Names,
): string {
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const code = currency ?? DEFAULT_CURRENCY;
  const rows = transactions.map((t) =>
    [
      cell(timestamp(t.date)),
      cell(t.type),
      t.type === 'expense' || t.categoryId
        ? cell(names.category(t.categoryId ? categoryById.get(t.categoryId) : undefined))
        : '""',
      cell(names.account(accountById.get(t.accountId))),
      cell(t.note),
      plainAmount(t.amount),
      cell(code),
    ].join(','),
  );
  // The byte order mark makes Excel read the file as UTF-8, which Arabic text needs.
  return `\ufeff${['date,type,category,account,note,amount,currency', ...rows].join('\r\n')}\r\n`;
}
