import { uuid } from 'expo';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { CategoryIconName } from '@/components/Icon';
import type { CategoryColorKey } from '@/theme/tokens';

import {
  ACCOUNT_SEED_KEYS,
  BILLS_SEED,
  EXPENSE_SEED_KEYS,
  OTHER_INCOME_SEED,
  type Account,
  type AccountChangeResult,
  type AccountInput,
  type AccountKind,
  type AccountSeedKey,
  type Budget,
  type Category,
  type CategoryDeleteMode,
  type CategoryInput,
  type Frequency,
  type NewCategory,
  type NewRecurring,
  type NewTransaction,
  type NewTransfer,
  type Recurring,
  type SeedKey,
  type Snapshot,
  type Transaction,
  type TransactionType,
  type Transfer,
} from './types';

const DATABASE_NAME = 'expenses.db';

/** Fixed ids of the starter accounts, so backups and tests can refer to them. */
export function seedAccountId(key: AccountSeedKey): string {
  return `acc_${key}`;
}

/** Starter categories as Nekla seeds them: colour and icon per seed key. */
const SEED_CATEGORIES: { key: SeedKey; kind: TransactionType; color: CategoryColorKey; icon: CategoryIconName }[] = [
  ...EXPENSE_SEED_KEYS.map((key) => ({ key, kind: 'expense' as const, color: key, icon: key })),
  { key: 'salary', kind: 'income', color: 'salary', icon: 'salary' },
  { key: 'freelance', kind: 'income', color: 'transport', icon: 'freelance' },
  { key: 'gift', kind: 'income', color: 'rent', icon: 'gift' },
  { key: 'other_income', kind: 'income', color: 'other', icon: 'other' },
];

/**
 * Each entry runs once, in order. Append new migrations; never edit old ones.
 * The first two keep their original seed lists (frozen below); the third brings them up to date.
 */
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
  // Accounts and transfers. Every transaction and repeat now belongs to an account; existing ones go to Cash.
  `
  CREATE TABLE accounts (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT,
    seed_key TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('cash', 'bank', 'instapay', 'wallet')),
    last4 TEXT,
    opening_balance INTEGER NOT NULL DEFAULT 0,
    include_in_total INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO accounts (id, seed_key, kind, sort_order) VALUES
    ('acc_cash', 'cash', 'cash', 0),
    ('acc_bank', 'bank', 'bank', 1),
    ('acc_instapay', 'instapay', 'instapay', 2),
    ('acc_wallet', 'wallet', 'wallet', 3);

  CREATE TABLE recurring_v3 (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    note TEXT NOT NULL DEFAULT '',
    frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
    start_date INTEGER NOT NULL,
    runs INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO recurring_v3 (id, type, amount, category_id, account_id, note, frequency, start_date, runs)
    SELECT id, type, amount, category_id, 'acc_cash', note, frequency, start_date, runs FROM recurring WHERE amount > 0;
  DROP TABLE recurring;
  ALTER TABLE recurring_v3 RENAME TO recurring;

  CREATE TABLE transfers (
    id TEXT PRIMARY KEY NOT NULL,
    from_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    to_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    amount INTEGER NOT NULL CHECK (amount > 0),
    fee INTEGER NOT NULL DEFAULT 0 CHECK (fee >= 0),
    note TEXT NOT NULL DEFAULT '',
    date INTEGER NOT NULL,
    CHECK (from_account_id <> to_account_id)
  );
  CREATE INDEX transfers_date ON transfers(date DESC);

  CREATE TABLE transactions_v3 (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    note TEXT NOT NULL DEFAULT '',
    date INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT 0,
    recurring_id TEXT REFERENCES recurring(id) ON DELETE SET NULL,
    transfer_id TEXT UNIQUE REFERENCES transfers(id) ON DELETE CASCADE
  );
  INSERT INTO transactions_v3 (id, type, amount, category_id, account_id, note, date, created_at)
    SELECT id, type, amount, category_id, 'acc_cash', note, date, date FROM transactions;
  DROP TABLE transactions;
  ALTER TABLE transactions_v3 RENAME TO transactions;
  CREATE INDEX transactions_date ON transactions(date DESC);
  CREATE INDEX transactions_account ON transactions(account_id);

  ALTER TABLE budgets ADD COLUMN alerts_on INTEGER NOT NULL DEFAULT 1;

  -- Starter categories take their current keys, colours and icons where the user has not changed them.
  UPDATE categories SET seed_key = 'entertainment' WHERE seed_key = 'fun';
  UPDATE categories SET seed_key = 'gift' WHERE seed_key = 'gifts';
  UPDATE categories SET color = 'entertainment' WHERE color = 'fun';
  UPDATE categories SET icon = 'entertainment' WHERE icon = 'fun';
  UPDATE categories SET color = 'salary', icon = 'salary' WHERE seed_key = 'salary' AND color = 'groceries' AND icon = 'work';
  UPDATE categories SET icon = 'freelance' WHERE seed_key = 'freelance' AND icon = 'phone';
  UPDATE categories SET color = 'rent' WHERE seed_key = 'gift' AND color = 'entertainment';
  `,
];

/** Seed lists of migrations 1 and 2, as they were written. Only used while running those migrations. */
const LEGACY_EXPENSE_SEEDS = ['food', 'groceries', 'transport', 'bills', 'fun', 'rent'];
const LEGACY_INCOME_SEEDS: { key: string; color: string; icon: string }[] = [
  { key: 'salary', color: 'groceries', icon: 'work' },
  { key: 'freelance', color: 'transport', icon: 'phone' },
  { key: 'gifts', color: 'fun', icon: 'gift' },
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
      if (version === 0) seedLegacyExpenseCategories(target);
      if (version === 1) seedLegacyIncomeCategories(target);
      if (version === 2) completeSeedCategories(target);
      target.execSync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

function seedLegacyExpenseCategories(target: SQLiteDatabase): void {
  LEGACY_EXPENSE_SEEDS.forEach((key, index) => {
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

function seedLegacyIncomeCategories(target: SQLiteDatabase): void {
  const first =
    target.getFirstSync<{ next: number }>('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM categories')
      ?.next ?? 0;
  LEGACY_INCOME_SEEDS.forEach((seed, index) => {
    target.runSync(
      "INSERT INTO categories (id, name, seed_key, color, icon, sort_order, kind) VALUES (?, NULL, ?, ?, ?, ?, 'income')",
      uuid.v4(),
      seed.key,
      seed.color,
      seed.icon,
      first + index,
    );
  });
}

/**
 * Adds the starter categories that are missing and puts the starter ones in their canvas order,
 * with the user's own categories after them.
 */
function completeSeedCategories(target: SQLiteDatabase): void {
  const existing = new Set(
    target
      .getAllSync<{ seed_key: string | null }>('SELECT seed_key FROM categories WHERE seed_key IS NOT NULL')
      .map((row) => row.seed_key),
  );
  target.runSync('UPDATE categories SET sort_order = sort_order + 100 WHERE seed_key IS NULL');
  const orderInKind = { expense: 0, income: 0 };
  for (const seed of SEED_CATEGORIES) {
    const order = orderInKind[seed.kind]++;
    if (existing.has(seed.key)) {
      target.runSync('UPDATE categories SET sort_order = ? WHERE seed_key = ?', order, seed.key);
    } else {
      target.runSync(
        'INSERT INTO categories (id, name, seed_key, color, icon, sort_order, kind) VALUES (?, NULL, ?, ?, ?, ?, ?)',
        uuid.v4(),
        seed.key,
        seed.color,
        seed.icon,
        order,
        seed.kind,
      );
    }
  }
}

/** Writes the starter accounts and categories into empty tables (after "Delete all data"). */
function seedFresh(target: SQLiteDatabase): void {
  ACCOUNT_SEED_KEYS.forEach((key, index) => {
    target.runSync(
      'INSERT INTO accounts (id, name, seed_key, kind, sort_order) VALUES (?, NULL, ?, ?, ?)',
      seedAccountId(key),
      key,
      key,
      index,
    );
  });
  const orderInKind = { expense: 0, income: 0 };
  for (const seed of SEED_CATEGORIES) {
    target.runSync(
      'INSERT INTO categories (id, name, seed_key, color, icon, sort_order, kind) VALUES (?, NULL, ?, ?, ?, ?, ?)',
      `cat_${seed.key}`,
      seed.key,
      seed.color,
      seed.icon,
      orderInKind[seed.kind]++,
      seed.kind,
    );
  }
}

function nextSortOrder(target: SQLiteDatabase, table: 'categories' | 'accounts'): number {
  return (
    target.getFirstSync<{ next: number }>(`SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM ${table}`)?.next ??
    0
  );
}

// --- Accounts ---

type AccountRow = {
  id: string;
  name: string | null;
  seed_key: string | null;
  kind: string;
  last4: string | null;
  opening_balance: number;
  include_in_total: number;
  sort_order: number;
  archived: number;
};

function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    name: row.name,
    seedKey: row.seed_key as AccountSeedKey | null,
    kind: row.kind as AccountKind,
    last4: row.last4,
    openingBalance: row.opening_balance,
    includeInTotal: row.include_in_total === 1,
    sortOrder: row.sort_order,
    archived: row.archived === 1,
  };
}

export function getAccounts(): Account[] {
  return db().getAllSync<AccountRow>('SELECT * FROM accounts ORDER BY sort_order, rowid').map(toAccount);
}

function writeAccount(target: SQLiteDatabase, account: Account): void {
  target.runSync(
    `INSERT INTO accounts (id, name, seed_key, kind, last4, opening_balance, include_in_total, sort_order, archived)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    account.id,
    account.name,
    account.seedKey,
    account.kind,
    account.last4,
    account.openingBalance,
    account.includeInTotal ? 1 : 0,
    account.sortOrder,
    account.archived ? 1 : 0,
  );
}

export function insertAccount(input: AccountInput, openingBalance: number): Account {
  const account: Account = {
    id: uuid.v4(),
    seedKey: null,
    openingBalance,
    sortOrder: nextSortOrder(db(), 'accounts'),
    archived: false,
    ...input,
  };
  writeAccount(db(), account);
  return account;
}

export function updateAccount(id: string, input: AccountInput, openingBalance: number): void {
  db().runSync(
    'UPDATE accounts SET name = ?, kind = ?, last4 = ?, include_in_total = ?, opening_balance = ? WHERE id = ?',
    input.name,
    input.kind,
    input.last4,
    input.includeInTotal ? 1 : 0,
    openingBalance,
    id,
  );
}

function activeAccountCount(): number {
  return db().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM accounts WHERE archived = 0')?.n ?? 0;
}

function isActive(id: string): boolean {
  return db().getFirstSync<{ archived: number }>('SELECT archived FROM accounts WHERE id = ?', id)?.archived === 0;
}

/** The last active account can't be archived, because Add needs an account to pay from. */
export function setAccountArchived(id: string, archived: boolean): AccountChangeResult {
  if (archived && isActive(id) && activeAccountCount() <= 1) return 'lastActive';
  db().runSync('UPDATE accounts SET archived = ? WHERE id = ?', archived ? 1 : 0, id);
  return 'ok';
}

/** An account is deleted only when nothing refers to it; otherwise the UI offers Archive. */
export function deleteAccount(id: string): AccountChangeResult {
  const used = db().getFirstSync<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM transactions WHERE account_id = ?1)
          + (SELECT COUNT(*) FROM transfers WHERE from_account_id = ?1 OR to_account_id = ?1)
          + (SELECT COUNT(*) FROM recurring WHERE account_id = ?1) AS n`,
    id,
  )?.n;
  if (used) return 'inUse';
  if (isActive(id) && activeAccountCount() <= 1) return 'lastActive';
  db().runSync('DELETE FROM accounts WHERE id = ?', id);
  return 'ok';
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

function writeCategory(target: SQLiteDatabase, c: Category): void {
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

export function insertCategory(input: NewCategory): Category {
  const category: Category = { id: uuid.v4(), seedKey: null, sortOrder: nextSortOrder(db(), 'categories'), ...input };
  writeCategory(db(), category);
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

/**
 * Deletes a category. Its budget goes with it and repeats carry on without a category.
 * - `move`: expenses lose their category (shown as "Other"); income moves to the starter "Other" income category.
 * - `deleteTransactions`: its transactions are deleted too, except transfer fees, which belong to their transfer.
 */
export function deleteCategory(id: string, mode: CategoryDeleteMode): void {
  const target = db();
  target.withTransactionSync(() => {
    if (mode === 'deleteTransactions') {
      target.runSync('DELETE FROM transactions WHERE category_id = ? AND transfer_id IS NULL', id);
    } else {
      const otherIncome = target.getFirstSync<{ id: string }>(
        'SELECT id FROM categories WHERE seed_key = ? AND id <> ?',
        OTHER_INCOME_SEED,
        id,
      )?.id;
      if (otherIncome) {
        target.runSync(
          "UPDATE transactions SET category_id = ? WHERE category_id = ? AND type = 'income'",
          otherIncome,
          id,
        );
      }
    }
    target.runSync('DELETE FROM categories WHERE id = ?', id);
  });
}

// --- Transactions ---

type TransactionRow = {
  id: string;
  type: string;
  amount: number;
  category_id: string | null;
  account_id: string;
  note: string;
  date: number;
  created_at: number;
  recurring_id: string | null;
  transfer_id: string | null;
};

function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type as TransactionType,
    amount: row.amount,
    categoryId: row.category_id,
    accountId: row.account_id,
    note: row.note,
    date: row.date,
    createdAt: row.created_at,
    recurringId: row.recurring_id,
    transferId: row.transfer_id,
  };
}

/** Newest first; ties keep a stable order. */
export function getTransactions(): Transaction[] {
  return db()
    .getAllSync<TransactionRow>('SELECT * FROM transactions ORDER BY date DESC, created_at DESC, id DESC')
    .map(toTransaction);
}

function writeTransaction(target: SQLiteDatabase, t: Transaction): void {
  target.runSync(
    `INSERT INTO transactions (id, type, amount, category_id, account_id, note, date, created_at, recurring_id, transfer_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    t.id,
    t.type,
    t.amount,
    t.categoryId,
    t.accountId,
    t.note,
    t.date,
    t.createdAt,
    t.recurringId,
    t.transferId,
  );
}

export function insertTransaction(
  input: NewTransaction,
  links: Partial<Pick<Transaction, 'recurringId' | 'transferId'>> = {},
): Transaction {
  const transaction: Transaction = {
    id: uuid.v4(),
    createdAt: Date.now(),
    recurringId: links.recurringId ?? null,
    transferId: links.transferId ?? null,
    ...input,
  };
  writeTransaction(db(), transaction);
  return transaction;
}

export function updateTransaction(id: string, input: NewTransaction): void {
  db().runSync(
    'UPDATE transactions SET type = ?, amount = ?, category_id = ?, account_id = ?, note = ?, date = ? WHERE id = ?',
    input.type,
    input.amount,
    input.categoryId,
    input.accountId,
    input.note,
    input.date,
    id,
  );
}

export function deleteTransaction(id: string): void {
  db().runSync('DELETE FROM transactions WHERE id = ? AND transfer_id IS NULL', id);
}

// --- Transfers ---

type TransferRow = {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  fee: number;
  note: string;
  date: number;
};

function toTransfer(row: TransferRow): Transfer {
  return {
    id: row.id,
    fromAccountId: row.from_account_id,
    toAccountId: row.to_account_id,
    amount: row.amount,
    fee: row.fee,
    note: row.note,
    date: row.date,
  };
}

export function getTransfers(): Transfer[] {
  return db().getAllSync<TransferRow>('SELECT * FROM transfers ORDER BY date DESC, rowid DESC').map(toTransfer);
}

function writeTransfer(target: SQLiteDatabase, t: Transfer): void {
  target.runSync(
    'INSERT INTO transfers (id, from_account_id, to_account_id, amount, fee, note, date) VALUES (?, ?, ?, ?, ?, ?, ?)',
    t.id,
    t.fromAccountId,
    t.toAccountId,
    t.amount,
    t.fee,
    t.note,
    t.date,
  );
}

function billsCategoryId(target: SQLiteDatabase): string | null {
  return target.getFirstSync<{ id: string }>('SELECT id FROM categories WHERE seed_key = ?', BILLS_SEED)?.id ?? null;
}

/** Adds, updates or removes the Bills expense that records a transfer's fee. */
function syncFee(target: SQLiteDatabase, transfer: Transfer): void {
  const existing = target.getFirstSync<{ id: string }>('SELECT id FROM transactions WHERE transfer_id = ?', transfer.id);
  if (transfer.fee <= 0) {
    if (existing) target.runSync('DELETE FROM transactions WHERE id = ?', existing.id);
    return;
  }
  if (existing) {
    target.runSync(
      'UPDATE transactions SET amount = ?, account_id = ?, date = ? WHERE id = ?',
      transfer.fee,
      transfer.fromAccountId,
      transfer.date,
      existing.id,
    );
    return;
  }
  writeTransaction(target, {
    id: uuid.v4(),
    type: 'expense',
    amount: transfer.fee,
    categoryId: billsCategoryId(target),
    accountId: transfer.fromAccountId,
    note: '',
    date: transfer.date,
    createdAt: Date.now(),
    recurringId: null,
    transferId: transfer.id,
  });
}

export function insertTransfer(input: NewTransfer): Transfer {
  const transfer: Transfer = { id: uuid.v4(), ...input };
  const target = db();
  target.withTransactionSync(() => {
    writeTransfer(target, transfer);
    syncFee(target, transfer);
  });
  return transfer;
}

export function updateTransfer(id: string, input: NewTransfer): void {
  const target = db();
  target.withTransactionSync(() => {
    target.runSync(
      'UPDATE transfers SET from_account_id = ?, to_account_id = ?, amount = ?, fee = ?, note = ?, date = ? WHERE id = ?',
      input.fromAccountId,
      input.toAccountId,
      input.amount,
      input.fee,
      input.note,
      input.date,
      id,
    );
    syncFee(target, { id, ...input });
  });
}

/** Its fee expense is deleted with it (foreign key cascade). */
export function deleteTransfer(id: string): void {
  db().runSync('DELETE FROM transfers WHERE id = ?', id);
}

// --- Budgets ---

export function getBudgets(): Budget[] {
  return db()
    .getAllSync<{ category_id: string; monthly_limit: number; alerts_on: number }>('SELECT * FROM budgets')
    .map((row) => ({ categoryId: row.category_id, monthlyLimit: row.monthly_limit, alertsOn: row.alerts_on === 1 }));
}

export function upsertBudget(budget: Budget): void {
  db().runSync(
    `INSERT INTO budgets (category_id, monthly_limit, alerts_on) VALUES (?, ?, ?)
     ON CONFLICT(category_id) DO UPDATE SET monthly_limit = excluded.monthly_limit, alerts_on = excluded.alerts_on`,
    budget.categoryId,
    budget.monthlyLimit,
    budget.alertsOn ? 1 : 0,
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
  account_id: string;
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
      accountId: row.account_id,
      note: row.note,
      frequency: row.frequency as Frequency,
      startDate: row.start_date,
      runs: row.runs,
    }));
}

function writeRecurring(target: SQLiteDatabase, rule: Recurring): void {
  target.runSync(
    `INSERT INTO recurring (id, type, amount, category_id, account_id, note, frequency, start_date, runs)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    rule.id,
    rule.type,
    rule.amount,
    rule.categoryId,
    rule.accountId,
    rule.note,
    rule.frequency,
    rule.startDate,
    rule.runs,
  );
}

/**
 * Adds a transaction and the rule that repeats it, as one step. The transaction is occurrence 0, so the rule
 * starts with `runs = 1` and never duplicates it.
 */
export function insertRepeatingTransaction(input: NewTransaction, frequency: Frequency): [Transaction, Recurring] {
  const target = db();
  const rule: Recurring = { id: uuid.v4(), ...input, frequency, startDate: input.date, runs: 1 };
  const transaction: Transaction = {
    id: uuid.v4(),
    createdAt: Date.now(),
    recurringId: rule.id,
    transferId: null,
    ...input,
  };
  target.withTransactionSync(() => {
    writeRecurring(target, rule);
    writeTransaction(target, transaction);
  });
  return [transaction, rule];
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
        insertTransaction(
          {
            type: rule.type,
            amount: rule.amount,
            categoryId: rule.categoryId,
            accountId: rule.accountId,
            note: rule.note,
            date,
          },
          { recurringId: rule.id },
        ),
      );
    }
    db().runSync('UPDATE recurring SET runs = ? WHERE id = ?', rule.runs + dates.length, rule.id);
  });
  return added;
}

// --- Backup, restore and delete all ---

export function getSnapshot(): Snapshot {
  return {
    accounts: getAccounts(),
    categories: getCategories(),
    transactions: getTransactions(),
    transfers: getTransfers(),
    budgets: getBudgets(),
    overallBudget: getOverallBudget(),
    recurring: getRecurring(),
  };
}

const DELETE_EVERYTHING = `
  DELETE FROM transactions; DELETE FROM transfers; DELETE FROM recurring; DELETE FROM budgets;
  DELETE FROM overall_budget; DELETE FROM categories; DELETE FROM accounts;
`;

/** Replaces everything in the database with the snapshot. Nothing changes if any row fails. */
export function replaceAll(snapshot: Snapshot): void {
  const target = db();
  target.withTransactionSync(() => {
    target.execSync(DELETE_EVERYTHING);
    for (const account of snapshot.accounts) writeAccount(target, account);
    for (const category of snapshot.categories) writeCategory(target, category);
    for (const transfer of snapshot.transfers) writeTransfer(target, transfer);
    for (const rule of snapshot.recurring) writeRecurring(target, rule);
    for (const transaction of snapshot.transactions) writeTransaction(target, transaction);
    for (const b of snapshot.budgets) {
      target.runSync(
        'INSERT INTO budgets (category_id, monthly_limit, alerts_on) VALUES (?, ?, ?)',
        b.categoryId,
        b.monthlyLimit,
        b.alertsOn ? 1 : 0,
      );
    }
    if (snapshot.overallBudget != null) {
      target.runSync('INSERT INTO overall_budget (id, monthly_limit) VALUES (1, ?)', snapshot.overallBudget);
    }
  });
}

/** Deletes everything and puts the starter accounts and categories back, like a fresh install. */
export function deleteAllData(): void {
  const target = db();
  target.withTransactionSync(() => {
    target.execSync(DELETE_EVERYTHING);
    seedFresh(target);
  });
}
