import { uuid } from 'expo';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { CategoryIconName } from '@/components/Icon';
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/theme/tokens';

import {
  INCOME_SEED_KEYS,
  type Budget,
  type Category,
  type CategoryInput,
  type Frequency,
  type NewCategory,
  type NewRecurring,
  type NewTransaction,
  type Recurring,
  type SeedKey,
  type Snapshot,
  type Transaction,
  type TransactionType,
} from './types';

const DATABASE_NAME = 'expenses.db';

/** Each entry runs once, in order. Append new migrations; never edit old ones. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE categories (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT,
    seed_key TEXT,
    color TEXT NOT NULL,
    icon TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE transactions (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
    note TEXT NOT NULL DEFAULT '',
    date INTEGER NOT NULL
  );
  CREATE INDEX transactions_date ON transactions(date DESC);
  CREATE TABLE budgets (
    category_id TEXT PRIMARY KEY NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    monthly_limit INTEGER NOT NULL CHECK (monthly_limit >= 0)
  );
  CREATE TABLE overall_budget (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    monthly_limit INTEGER NOT NULL CHECK (monthly_limit >= 0)
  );
  `,
  `
  ALTER TABLE categories ADD COLUMN kind TEXT NOT NULL DEFAULT 'expense';
  CREATE TABLE recurring (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
    note TEXT NOT NULL DEFAULT '',
    frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
    start_date INTEGER NOT NULL,
    runs INTEGER NOT NULL DEFAULT 0
  );
  `,
];

let database: SQLiteDatabase | null = null;

function db(): SQLiteDatabase {
  if (database) return database;
  const opened = openDatabaseSync(DATABASE_NAME);
  opened.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(opened);
  database = opened;
  return opened;
}

function migrate(target: SQLiteDatabase): void {
  const current = target.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    target.withTransactionSync(() => {
      target.execSync(MIGRATIONS[version]);
      if (version === 0) seedCategories(target);
      if (version === 1) seedIncomeCategories(target);
      target.execSync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

/** The six starter categories. Their colour key doubles as icon name and translation key. */
function seedCategories(target: SQLiteDatabase): void {
  CATEGORY_COLOR_KEYS.forEach((key, index) => {
    target.runSync(
      'INSERT INTO categories (id, name, seed_key, color, icon, sort_order) VALUES (?, NULL, ?, ?, ?, ?)',
      uuid.v4(),
      key,
      key,
      key,
      index,
    );
  });
}

/** Starter income categories, added after the expense ones. */
const INCOME_SEEDS: Record<(typeof INCOME_SEED_KEYS)[number], { color: CategoryColorKey; icon: CategoryIconName }> = {
  salary: { color: 'groceries', icon: 'work' },
  freelance: { color: 'transport', icon: 'phone' },
  gifts: { color: 'fun', icon: 'gift' },
};

function seedIncomeCategories(target: SQLiteDatabase): void {
  const first =
    target.getFirstSync<{ next: number }>('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM categories')
      ?.next ?? 0;
  INCOME_SEED_KEYS.forEach((key, index) => {
    target.runSync(
      "INSERT INTO categories (id, name, seed_key, color, icon, sort_order, kind) VALUES (?, NULL, ?, ?, ?, ?, 'income')",
      uuid.v4(),
      key,
      INCOME_SEEDS[key].color,
      INCOME_SEEDS[key].icon,
      first + index,
    );
  });
}

// --- Categories ---

type CategoryRow = {
  id: string;
  kind: string;
  name: string | null;
  seed_key: string | null;
  color: string;
  icon: string;
  sort_order: number;
};

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    kind: row.kind as TransactionType,
    name: row.name,
    seedKey: row.seed_key as SeedKey | null,
    color: row.color as CategoryColorKey,
    icon: row.icon as CategoryIconName,
    sortOrder: row.sort_order,
  };
}

export function getCategories(): Category[] {
  return db().getAllSync<CategoryRow>('SELECT * FROM categories ORDER BY sort_order, rowid').map(toCategory);
}

export function insertCategory(input: NewCategory): Category {
  const next =
    db().getFirstSync<{ next: number }>('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM categories')
      ?.next ?? 0;
  const category: Category = { id: uuid.v4(), seedKey: null, sortOrder: next, ...input };
  db().runSync(
    'INSERT INTO categories (id, name, seed_key, color, icon, sort_order, kind) VALUES (?, ?, NULL, ?, ?, ?, ?)',
    category.id,
    category.name,
    category.color,
    category.icon,
    category.sortOrder,
    category.kind,
  );
  return category;
}

export function updateCategory(id: string, input: CategoryInput): void {
  db().runSync(
    'UPDATE categories SET name = ?, color = ?, icon = ? WHERE id = ?',
    input.name,
    input.color,
    input.icon,
    id,
  );
}

/** Its transactions and repeats become uncategorised and its budget is removed (see the foreign keys). */
export function deleteCategory(id: string): void {
  db().runSync('DELETE FROM categories WHERE id = ?', id);
}

// --- Transactions ---

type TransactionRow = {
  id: string;
  type: string;
  amount: number;
  category_id: string | null;
  note: string;
  date: number;
};

function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type as TransactionType,
    amount: row.amount,
    categoryId: row.category_id,
    note: row.note,
    date: row.date,
  };
}

/** Newest first. */
export function getTransactions(): Transaction[] {
  return db()
    .getAllSync<TransactionRow>('SELECT * FROM transactions ORDER BY date DESC, rowid DESC')
    .map(toTransaction);
}

export function insertTransaction(input: NewTransaction): Transaction {
  const transaction: Transaction = { id: uuid.v4(), ...input };
  db().runSync(
    'INSERT INTO transactions (id, type, amount, category_id, note, date) VALUES (?, ?, ?, ?, ?, ?)',
    transaction.id,
    transaction.type,
    transaction.amount,
    transaction.categoryId,
    transaction.note,
    transaction.date,
  );
  return transaction;
}

export function updateTransaction(id: string, input: NewTransaction): void {
  db().runSync(
    'UPDATE transactions SET type = ?, amount = ?, category_id = ?, note = ?, date = ? WHERE id = ?',
    input.type,
    input.amount,
    input.categoryId,
    input.note,
    input.date,
    id,
  );
}

export function deleteTransaction(id: string): void {
  db().runSync('DELETE FROM transactions WHERE id = ?', id);
}

// --- Budgets ---

export function getBudgets(): Budget[] {
  return db()
    .getAllSync<{ category_id: string; monthly_limit: number }>('SELECT * FROM budgets')
    .map((row) => ({ categoryId: row.category_id, monthlyLimit: row.monthly_limit }));
}

export function upsertBudget(budget: Budget): void {
  db().runSync(
    `INSERT INTO budgets (category_id, monthly_limit) VALUES (?, ?)
     ON CONFLICT(category_id) DO UPDATE SET monthly_limit = excluded.monthly_limit`,
    budget.categoryId,
    budget.monthlyLimit,
  );
}

export function deleteBudget(categoryId: string): void {
  db().runSync('DELETE FROM budgets WHERE category_id = ?', categoryId);
}

/** null when the user has not set an overall monthly budget. */
export function getOverallBudget(): number | null {
  return (
    db().getFirstSync<{ monthly_limit: number }>('SELECT monthly_limit FROM overall_budget WHERE id = 1')
      ?.monthly_limit ?? null
  );
}

export function setOverallBudget(monthlyLimit: number | null): void {
  if (monthlyLimit == null) {
    db().runSync('DELETE FROM overall_budget WHERE id = 1');
    return;
  }
  db().runSync(
    `INSERT INTO overall_budget (id, monthly_limit) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET monthly_limit = excluded.monthly_limit`,
    monthlyLimit,
  );
}

// --- Recurring transactions ---

type RecurringRow = {
  id: string;
  type: string;
  amount: number;
  category_id: string | null;
  note: string;
  frequency: string;
  start_date: number;
  runs: number;
};

export function getRecurring(): Recurring[] {
  return db()
    .getAllSync<RecurringRow>('SELECT * FROM recurring ORDER BY rowid')
    .map((row) => ({
      id: row.id,
      type: row.type as TransactionType,
      amount: row.amount,
      categoryId: row.category_id,
      note: row.note,
      frequency: row.frequency as Frequency,
      startDate: row.start_date,
      runs: row.runs,
    }));
}

function writeRecurring(target: SQLiteDatabase, rule: Recurring): void {
  target.runSync(
    `INSERT INTO recurring (id, type, amount, category_id, note, frequency, start_date, runs)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    rule.id,
    rule.type,
    rule.amount,
    rule.categoryId,
    rule.note,
    rule.frequency,
    rule.startDate,
    rule.runs,
  );
}

export function insertRecurring(input: NewRecurring): Recurring {
  const rule: Recurring = { id: uuid.v4(), ...input };
  writeRecurring(db(), rule);
  return rule;
}

export function deleteRecurring(id: string): void {
  db().runSync('DELETE FROM recurring WHERE id = ?', id);
}

/** Adds the due occurrences of one rule and moves its counter forward, as a single step. */
export function insertOccurrences(rule: Recurring, dates: number[]): Transaction[] {
  const added: Transaction[] = [];
  db().withTransactionSync(() => {
    for (const date of dates) {
      added.push(
        insertTransaction({
          type: rule.type,
          amount: rule.amount,
          categoryId: rule.categoryId,
          note: rule.note,
          date,
        }),
      );
    }
    db().runSync('UPDATE recurring SET runs = ? WHERE id = ?', rule.runs + dates.length, rule.id);
  });
  return added;
}

// --- Backup ---

export function getSnapshot(): Snapshot {
  return {
    categories: getCategories(),
    transactions: getTransactions(),
    budgets: getBudgets(),
    overallBudget: getOverallBudget(),
    recurring: getRecurring(),
  };
}

/** Replaces everything in the database with the snapshot. Nothing changes if any row fails. */
export function replaceAll(snapshot: Snapshot): void {
  const target = db();
  target.withTransactionSync(() => {
    target.execSync(
      'DELETE FROM recurring; DELETE FROM budgets; DELETE FROM transactions; DELETE FROM overall_budget; DELETE FROM categories;',
    );
    for (const c of snapshot.categories) {
      target.runSync(
        'INSERT INTO categories (id, name, seed_key, color, icon, sort_order, kind) VALUES (?, ?, ?, ?, ?, ?, ?)',
        c.id,
        c.name,
        c.seedKey,
        c.color,
        c.icon,
        c.sortOrder,
        c.kind,
      );
    }
    for (const t of snapshot.transactions) {
      target.runSync(
        'INSERT INTO transactions (id, type, amount, category_id, note, date) VALUES (?, ?, ?, ?, ?, ?)',
        t.id,
        t.type,
        t.amount,
        t.categoryId,
        t.note,
        t.date,
      );
    }
    for (const b of snapshot.budgets) {
      target.runSync('INSERT INTO budgets (category_id, monthly_limit) VALUES (?, ?)', b.categoryId, b.monthlyLimit);
    }
    if (snapshot.overallBudget != null) {
      target.runSync('INSERT INTO overall_budget (id, monthly_limit) VALUES (1, ?)', snapshot.overallBudget);
    }
    for (const rule of snapshot.recurring) writeRecurring(target, rule);
  });
}
