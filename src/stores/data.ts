import { create } from 'zustand';

import * as database from '@/db/database';
import type {
  Account,
  AccountChangeResult,
  AccountInput,
  Budget,
  Category,
  CategoryDeleteMode,
  CategoryInput,
  Frequency,
  NewCategory,
  NewTransaction,
  NewTransfer,
  Recurring,
  Snapshot,
  Transaction,
  Transfer,
} from '@/db/types';
import { dueOccurrences } from '@/lib/recurring';

type DataState = Snapshot & {
  loaded: boolean;

  /** Reads everything from SQLite. Call once at startup and after bulk changes. */
  load: () => void;
  /** Replaces all data with a backup's contents. */
  restore: (snapshot: Snapshot) => void;
  /** Deletes everything and puts the starter accounts and categories back. */
  deleteAll: () => void;

  addTransaction: (input: NewTransaction, repeat?: Frequency) => Transaction;
  updateTransaction: (id: string, input: NewTransaction) => void;
  removeTransaction: (id: string) => void;

  addTransfer: (input: NewTransfer) => Transfer;
  updateTransfer: (id: string, input: NewTransfer) => void;
  removeTransfer: (id: string) => void;

  addAccount: (input: AccountInput, openingBalance: number) => Account;
  updateAccount: (id: string, input: AccountInput, openingBalance: number) => void;
  setAccountArchived: (id: string, archived: boolean) => AccountChangeResult;
  removeAccount: (id: string) => AccountChangeResult;

  removeRecurring: (id: string) => void;
  /** Adds the repeats that have come due. Returns how many transactions were added. */
  runRecurring: (now?: number) => number;

  addCategory: (input: NewCategory) => Category;
  updateCategory: (id: string, input: CategoryInput) => void;
  removeCategory: (id: string, mode: CategoryDeleteMode) => void;

  setBudget: (budget: Budget) => void;
  removeBudget: (categoryId: string) => void;
  setOverallBudget: (monthlyLimit: number | null) => void;
};

function byNewest(a: Transaction, b: Transaction): number {
  return b.date - a.date || b.createdAt - a.createdAt;
}

function transfersByNewest(a: Transfer, b: Transfer): number {
  return b.date - a.date;
}

/**
 * In-memory copy of the SQLite data. Every action writes to the database first,
 * then updates the state, so screens re-render without re-querying.
 */
export const useData = create<DataState>()((set, get) => ({
  loaded: false,
  accounts: [],
  categories: [],
  transactions: [],
  transfers: [],
  budgets: [],
  overallBudget: null,
  recurring: [],

  load: () => set({ loaded: true, ...database.getSnapshot() }),

  restore: (snapshot) => {
    database.replaceAll(snapshot);
    get().load();
  },

  deleteAll: () => {
    database.deleteAllData();
    get().load();
  },

  addTransaction: (input, repeat) => {
    if (repeat) {
      const [transaction, rule] = database.insertRepeatingTransaction(input, repeat);
      set({
        transactions: [transaction, ...get().transactions].sort(byNewest),
        recurring: [...get().recurring, rule],
      });
      return transaction;
    }
    const transaction = database.insertTransaction(input);
    set({ transactions: [transaction, ...get().transactions].sort(byNewest) });
    return transaction;
  },

  updateTransaction: (id, input) => {
    database.updateTransaction(id, input);
    set({
      transactions: get()
        .transactions.map((t) => (t.id === id ? { ...t, ...input } : t))
        .sort(byNewest),
    });
  },

  removeTransaction: (id) => {
    database.deleteTransaction(id);
    set({ transactions: get().transactions.filter((t) => t.id !== id || t.transferId != null) });
  },

  // A transfer also writes its fee expense, so the transactions are read back after each change.
  addTransfer: (input) => {
    const transfer = database.insertTransfer(input);
    set({
      transfers: [transfer, ...get().transfers].sort(transfersByNewest),
      transactions: database.getTransactions(),
    });
    return transfer;
  },

  updateTransfer: (id, input) => {
    database.updateTransfer(id, input);
    set({
      transfers: get()
        .transfers.map((t) => (t.id === id ? { id, ...input } : t))
        .sort(transfersByNewest),
      transactions: database.getTransactions(),
    });
  },

  removeTransfer: (id) => {
    database.deleteTransfer(id);
    set({
      transfers: get().transfers.filter((t) => t.id !== id),
      transactions: get().transactions.filter((t) => t.transferId !== id),
    });
  },

  addAccount: (input, openingBalance) => {
    const account = database.insertAccount(input, openingBalance);
    set({ accounts: [...get().accounts, account] });
    return account;
  },

  updateAccount: (id, input, openingBalance) => {
    database.updateAccount(id, input, openingBalance);
    set({ accounts: get().accounts.map((a) => (a.id === id ? { ...a, ...input, openingBalance } : a)) });
  },

  setAccountArchived: (id, archived) => {
    const result = database.setAccountArchived(id, archived);
    if (result === 'ok') set({ accounts: get().accounts.map((a) => (a.id === id ? { ...a, archived } : a)) });
    return result;
  },

  removeAccount: (id) => {
    const result = database.deleteAccount(id);
    if (result === 'ok') set({ accounts: get().accounts.filter((a) => a.id !== id) });
    return result;
  },

  removeRecurring: (id) => {
    database.deleteRecurring(id);
    set({
      recurring: get().recurring.filter((r) => r.id !== id),
      transactions: get().transactions.map((t) => (t.recurringId === id ? { ...t, recurringId: null } : t)),
    });
  },

  runRecurring: (now = Date.now()) => {
    const added: Transaction[] = [];
    const rules: Recurring[] = get().recurring.map((rule) => {
      const dates = dueOccurrences(rule, now);
      if (dates.length === 0) return rule;
      added.push(...database.insertOccurrences(rule, dates));
      return { ...rule, runs: rule.runs + dates.length };
    });
    if (added.length > 0) {
      set({ recurring: rules, transactions: [...added, ...get().transactions].sort(byNewest) });
    }
    return added.length;
  },

  addCategory: (input) => {
    const category = database.insertCategory(input);
    set({ categories: [...get().categories, category] });
    return category;
  },

  updateCategory: (id, input) => {
    database.updateCategory(id, input);
    set({ categories: get().categories.map((c) => (c.id === id ? { ...c, ...input } : c)) });
  },

  removeCategory: (id, mode) => {
    database.deleteCategory(id, mode);
    // Transactions may move to another category or be deleted, so they are read back.
    set({
      categories: get().categories.filter((c) => c.id !== id),
      budgets: get().budgets.filter((b) => b.categoryId !== id),
      transactions: database.getTransactions(),
      recurring: get().recurring.map((r) => (r.categoryId === id ? { ...r, categoryId: null } : r)),
    });
  },

  setBudget: (budget) => {
    database.upsertBudget(budget);
    set({ budgets: [...get().budgets.filter((b) => b.categoryId !== budget.categoryId), budget] });
  },

  removeBudget: (categoryId) => {
    database.deleteBudget(categoryId);
    set({ budgets: get().budgets.filter((b) => b.categoryId !== categoryId) });
  },

  setOverallBudget: (monthlyLimit) => {
    database.setOverallBudget(monthlyLimit);
    set({ overallBudget: monthlyLimit });
  },
}));

/** Active accounts, in their order. */
export function activeAccounts(accounts: Account[]): Account[] {
  return accounts.filter((a) => !a.archived);
}
