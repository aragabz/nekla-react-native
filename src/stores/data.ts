import { create } from 'zustand';

import * as database from '@/db/database';
import type {
  Budget,
  Category,
  CategoryInput,
  NewCategory,
  NewRecurring,
  NewTransaction,
  Recurring,
  Snapshot,
  Transaction,
} from '@/db/types';
import { dueOccurrences } from '@/lib/recurring';

type DataState = {
  loaded: boolean;
  categories: Category[];
  /** Newest first. */
  transactions: Transaction[];
  budgets: Budget[];
  /** Overall monthly budget in minor units; null when not set. */
  overallBudget: number | null;
  recurring: Recurring[];

  /** Reads everything from SQLite. Call once at startup. */
  load: () => void;
  /** Replaces all data with a backup's contents. */
  restore: (snapshot: Snapshot) => void;

  addTransaction: (input: NewTransaction) => Transaction;
  updateTransaction: (id: string, input: NewTransaction) => void;
  removeTransaction: (id: string) => void;

  addRecurring: (input: NewRecurring) => Recurring;
  removeRecurring: (id: string) => void;
  /** Adds the repeats that have come due. Returns how many transactions were added. */
  runRecurring: (now?: number) => number;

  addCategory: (input: NewCategory) => Category;
  updateCategory: (id: string, input: CategoryInput) => void;
  removeCategory: (id: string) => void;

  setBudget: (categoryId: string, monthlyLimit: number) => void;
  removeBudget: (categoryId: string) => void;
  setOverallBudget: (monthlyLimit: number | null) => void;
};

function byNewest(a: Transaction, b: Transaction): number {
  return b.date - a.date;
}

/**
 * In-memory copy of the SQLite data. Every action writes to the database first,
 * then updates the state, so screens re-render without re-querying.
 */
export const useData = create<DataState>()((set, get) => ({
  loaded: false,
  categories: [],
  transactions: [],
  budgets: [],
  overallBudget: null,
  recurring: [],

  load: () => set({ loaded: true, ...database.getSnapshot() }),

  restore: (snapshot) => {
    database.replaceAll(snapshot);
    get().load();
  },

  addRecurring: (input) => {
    const rule = database.insertRecurring(input);
    set({ recurring: [...get().recurring, rule] });
    return rule;
  },

  removeRecurring: (id) => {
    database.deleteRecurring(id);
    set({ recurring: get().recurring.filter((r) => r.id !== id) });
  },

  runRecurring: (now = Date.now()) => {
    const added: Transaction[] = [];
    const rules = get().recurring.map((rule) => {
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

  addTransaction: (input) => {
    const transaction = database.insertTransaction(input);
    set({ transactions: [transaction, ...get().transactions].sort(byNewest) });
    return transaction;
  },

  updateTransaction: (id, input) => {
    database.updateTransaction(id, input);
    set({
      transactions: get()
        .transactions.map((t) => (t.id === id ? { id, ...input } : t))
        .sort(byNewest),
    });
  },

  removeTransaction: (id) => {
    database.deleteTransaction(id);
    set({ transactions: get().transactions.filter((t) => t.id !== id) });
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

  removeCategory: (id) => {
    database.deleteCategory(id);
    set({
      categories: get().categories.filter((c) => c.id !== id),
      budgets: get().budgets.filter((b) => b.categoryId !== id),
      transactions: get().transactions.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t)),
      recurring: get().recurring.map((r) => (r.categoryId === id ? { ...r, categoryId: null } : r)),
    });
  },

  setBudget: (categoryId, monthlyLimit) => {
    database.upsertBudget({ categoryId, monthlyLimit });
    set({
      budgets: [...get().budgets.filter((b) => b.categoryId !== categoryId), { categoryId, monthlyLimit }],
    });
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
