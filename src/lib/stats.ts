import type { Account, Transaction, Transfer } from '@/db/types';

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

/** Expense totals per category id (null = no category, shown as "Other") with start <= date < end. */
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

/**
 * Balance of every account: opening + income − expenses + transfers in − transfers out.
 * A transfer's fee is an ordinary expense on the "from" account, so it is subtracted once.
 */
export function accountBalances(
  accounts: Account[],
  transactions: Transaction[],
  transfers: Transfer[],
): Map<string, number> {
  const balances = new Map(accounts.map((a) => [a.id, a.openingBalance]));
  const add = (id: string, amount: number) => balances.set(id, (balances.get(id) ?? 0) + amount);
  for (const t of transactions) add(t.accountId, t.type === 'income' ? t.amount : -t.amount);
  for (const t of transfers) {
    add(t.fromAccountId, -t.amount);
    add(t.toAccountId, t.amount);
  }
  return balances;
}

/** Sum of the active accounts that are included in the total. */
export function totalBalance(accounts: Account[], balances: Map<string, number>): number {
  return accounts
    .filter((a) => !a.archived && a.includeInTotal)
    .reduce((sum, a) => sum + (balances.get(a.id) ?? 0), 0);
}
