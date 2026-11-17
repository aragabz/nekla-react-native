import type { Transaction } from '@/db/types';

export type Totals = { spent: number; income: number };

/** Sums expenses and income with start <= date < end. Amounts are minor units. */
export function totalsInRange(transactions: Transaction[], start: number, end: number): Totals {
  const totals: Totals = { spent: 0, income: 0 };
  for (const transaction of transactions) {
    if (transaction.date < start || transaction.date >= end) continue;
    if (transaction.type === 'expense') totals.spent += transaction.amount;
    else totals.income += transaction.amount;
  }
  return totals;
}

/** Expense totals per category id (null = uncategorised) with start <= date < end. */
export function spentByCategory(
  transactions: Transaction[],
  start: number,
  end: number,
): Map<string | null, number> {
  const result = new Map<string | null, number>();
  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue;
    if (transaction.date < start || transaction.date >= end) continue;
    result.set(transaction.categoryId, (result.get(transaction.categoryId) ?? 0) + transaction.amount);
  }
  return result;
}
