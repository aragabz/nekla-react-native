import { CATEGORY_ICONS, type CategoryIconName } from '@/components/Icon';
import {
  ACCOUNT_KINDS,
  ACCOUNT_SEED_KEYS,
  EXPENSE_SEED_KEYS,
  INCOME_SEED_KEYS,
  MAX_AMOUNT_MINOR,
  MAX_BUDGET_MINOR,
  NAME_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  supportsLast4,
  type Account,
  type AccountKind,
  type AccountSeedKey,
  type Budget,
  type Category,
  type Frequency,
  type Recurring,
  type SeedKey,
  type Snapshot,
  type Transaction,
  type TransactionType,
  type Transfer,
} from '@/db/types';
import { CURRENCIES, type Currency } from '@/stores/settings';
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/theme/tokens';

const APP_ID = 'personal-expense-manager';
/** Version 2 added accounts and transfers. Version 1 files are still read. */
const FORMAT_VERSION = 2;

export type Backup = { snapshot: Snapshot; currency: Currency | null; exportedAt: number | null };

/** Why a file could not be restored; each has its own message. */
export type BackupErrorKind = 'notBackup' | 'newer' | 'damaged';

export class BackupError extends Error {
  constructor(
    readonly kind: BackupErrorKind,
    detail: string,
  ) {
    super(`Invalid backup (${kind}): ${detail}`);
  }
}

export function buildBackup(snapshot: Snapshot, currency: Currency | null, now: number = Date.now()): string {
  return JSON.stringify(
    {
      app: APP_ID,
      version: FORMAT_VERSION,
      exportedAt: new Date(now).toISOString(),
      currency,
      accounts: snapshot.accounts,
      categories: snapshot.categories,
      transactions: snapshot.transactions,
      transfers: snapshot.transfers,
      budgets: snapshot.budgets,
      overallBudget: snapshot.overallBudget,
      recurring: snapshot.recurring,
    },
    null,
    2,
  );
}

const TYPES: readonly string[] = ['expense', 'income'];
const FREQUENCIES: readonly string[] = ['weekly', 'monthly', 'yearly'];
const SEED_KEYS: readonly string[] = [...EXPENSE_SEED_KEYS, ...INCOME_SEED_KEYS];
/** Keys and colours that version 1 used and later versions renamed. */
const LEGACY_RENAMES: Record<string, string> = { fun: 'entertainment', gifts: 'gift' };

function fail(what: string): never {
  throw new BackupError('damaged', what);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function list(value: unknown, what: string): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) fail(what);
  return value as Record<string, unknown>[];
}

function id(value: unknown, what: string): string {
  if (typeof value !== 'string' || value === '' || value.length > 100) fail(what);
  return value as string;
}

/** Whole minor units in [min, max]. A quoted number is refused. */
function amount(value: unknown, what: string, min = 1, max = MAX_AMOUNT_MINOR): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) fail(what);
  return value as number;
}

function count(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) fail(what);
  return value as number;
}

function date(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || Number.isNaN(new Date(value).getTime())) fail(what);
  return value as number;
}

function bool(value: unknown, what: string, fallback?: boolean): boolean {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'boolean') fail(what);
  return value as boolean;
}

function oneOf<T extends string>(value: unknown, allowed: readonly string[], what: string): T {
  const key = typeof value === 'string' ? (LEGACY_RENAMES[value] ?? value) : value;
  if (typeof key !== 'string' || !allowed.includes(key)) fail(what);
  return key as T;
}

function text(value: unknown, what: string, max: number): string {
  if (typeof value !== 'string' || value.length > max) fail(what);
  return value as string;
}

function optionalName(value: unknown, what: string): string | null {
  return value == null ? null : text(value, what, NAME_MAX_LENGTH);
}

/** The starter accounts, for version 1 files, which had none. */
function legacyAccounts(): Account[] {
  return ACCOUNT_SEED_KEYS.map((key, index) => ({
    id: `acc_${key}`,
    name: null,
    seedKey: key,
    kind: key,
    last4: null,
    openingBalance: 0,
    includeInTotal: true,
    sortOrder: index,
    archived: false,
  }));
}

/**
 * Reads a backup file's text. All or nothing: every field is checked, because the file comes from outside the
 * app. Throws a `BackupError` when the file is not a usable backup.
 */
export function parseBackup(json: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError('notBackup', 'not JSON');
  }
  if (!isRecord(raw) || raw.app !== APP_ID) throw new BackupError('notBackup', 'not a backup of this app');
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) fail('version');
  if (raw.version > FORMAT_VERSION) throw new BackupError('newer', `version ${raw.version}`);
  const legacy = raw.version === 1;

  const seen = new Set<string>();
  const unique = (value: unknown, what: string): string => {
    const key = id(value, what);
    if (seen.has(key)) fail(`duplicate ${what}`);
    seen.add(key);
    return key;
  };

  const accounts: Account[] = legacy
    ? legacyAccounts()
    : list(raw.accounts, 'accounts').map((a, index) => {
        const kind = oneOf<AccountKind>(a.kind, ACCOUNT_KINDS, 'account kind');
        const last4 = a.last4 == null ? null : text(a.last4, 'account last 4', 4);
        if (last4 != null && (!/^\d{4}$/.test(last4) || !supportsLast4(kind))) fail('account last 4');
        return {
          id: unique(a.id, 'account id'),
          name: optionalName(a.name, 'account name'),
          seedKey: a.seedKey == null ? null : oneOf<AccountSeedKey>(a.seedKey, ACCOUNT_SEED_KEYS, 'account seed'),
          kind,
          last4,
          openingBalance: amount(a.openingBalance, 'opening balance', -MAX_BUDGET_MINOR, MAX_BUDGET_MINOR),
          includeInTotal: bool(a.includeInTotal, 'include in total'),
          sortOrder: typeof a.sortOrder === 'number' && Number.isSafeInteger(a.sortOrder) ? a.sortOrder : index,
          archived: bool(a.archived, 'archived'),
        };
      });
  if (legacy) accounts.forEach((a) => seen.add(a.id));
  for (const a of accounts) if (a.name == null && a.seedKey == null) fail('account without a name');
  if (!accounts.some((a) => !a.archived)) fail('no active account');
  const accountIds = new Set(accounts.map((a) => a.id));
  const accountRef = (value: unknown, what: string): string => {
    if (legacy) return 'acc_cash';
    const ref = id(value, what);
    if (!accountIds.has(ref)) fail(what);
    return ref;
  };

  const categories: Category[] = list(raw.categories, 'categories').map((c, index) => ({
    id: unique(c.id, 'category id'),
    // Backups made before income categories existed have no kind.
    kind: c.kind === undefined ? 'expense' : oneOf<TransactionType>(c.kind, TYPES, 'category kind'),
    name: optionalName(c.name, 'category name'),
    seedKey: c.seedKey == null ? null : oneOf<SeedKey>(c.seedKey, SEED_KEYS, 'category seed'),
    color: oneOf<CategoryColorKey>(c.color, CATEGORY_COLOR_KEYS, 'category colour'),
    icon: oneOf<CategoryIconName>(c.icon, CATEGORY_ICONS, 'category icon'),
    sortOrder: typeof c.sortOrder === 'number' && Number.isSafeInteger(c.sortOrder) ? c.sortOrder : index,
  }));
  for (const c of categories) if (c.name == null && c.seedKey == null) fail('category without a name');
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  // A reference to a category that is not in the file becomes "no category"; one of the wrong kind is refused.
  const categoryRef = (value: unknown, type: TransactionType, what: string): string | null => {
    if (typeof value !== 'string') return null;
    const category = categoryById.get(value);
    if (!category) return null;
    if (category.kind !== type) fail(`${what} kind`);
    return category.id;
  };

  const transfers: Transfer[] = legacy
    ? []
    : list(raw.transfers, 'transfers').map((t) => {
        const transfer: Transfer = {
          id: unique(t.id, 'transfer id'),
          fromAccountId: accountRef(t.fromAccountId, 'transfer from'),
          toAccountId: accountRef(t.toAccountId, 'transfer to'),
          amount: amount(t.amount, 'transfer amount'),
          fee: amount(t.fee ?? 0, 'transfer fee', 0),
          note: text(t.note ?? '', 'transfer note', NOTE_MAX_LENGTH),
          date: date(t.date, 'transfer date'),
        };
        if (transfer.fromAccountId === transfer.toAccountId) fail('transfer to the same account');
        return transfer;
      });
  const transferIds = new Set(transfers.map((t) => t.id));

  const recurring: Recurring[] = list(raw.recurring ?? [], 'recurring').map((r) => {
    const type = oneOf<TransactionType>(r.type, TYPES, 'recurring type');
    return {
      id: unique(r.id, 'recurring id'),
      type,
      amount: amount(r.amount, 'recurring amount'),
      categoryId: categoryRef(r.categoryId, type, 'recurring category'),
      accountId: accountRef(r.accountId, 'recurring account'),
      note: text(r.note ?? '', 'recurring note', NOTE_MAX_LENGTH),
      frequency: oneOf<Frequency>(r.frequency, FREQUENCIES, 'recurring frequency'),
      startDate: date(r.startDate, 'recurring start'),
      runs: count(r.runs, 'recurring runs'),
    };
  });
  const recurringIds = new Set(recurring.map((r) => r.id));

  const feeOf = new Set<string>();
  const transactions: Transaction[] = list(raw.transactions, 'transactions').map((t) => {
    const type = oneOf<TransactionType>(t.type, TYPES, 'transaction type');
    const when = date(t.date, 'transaction date');
    let transferId: string | null = null;
    if (t.transferId != null) {
      transferId = id(t.transferId, 'transaction transfer');
      if (!transferIds.has(transferId) || feeOf.has(transferId) || type !== 'expense') fail('transaction transfer');
      feeOf.add(transferId);
    }
    return {
      id: unique(t.id, 'transaction id'),
      type,
      amount: amount(t.amount, 'transaction amount'),
      categoryId: categoryRef(t.categoryId, type, 'transaction category'),
      accountId: accountRef(t.accountId, 'transaction account'),
      note: text(t.note ?? '', 'transaction note', NOTE_MAX_LENGTH),
      date: when,
      createdAt: typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : when,
      recurringId: typeof t.recurringId === 'string' && recurringIds.has(t.recurringId) ? t.recurringId : null,
      transferId,
    };
  });

  const budgeted = new Set<string>();
  const budgets: Budget[] = list(raw.budgets, 'budgets').flatMap((b) => {
    const categoryId = typeof b.categoryId === 'string' && categoryById.has(b.categoryId) ? b.categoryId : null;
    if (categoryId == null) return [];
    if (budgeted.has(categoryId)) fail('duplicate budget');
    if (categoryById.get(categoryId)?.kind !== 'expense') fail('budget category kind');
    budgeted.add(categoryId);
    return [
      {
        categoryId,
        monthlyLimit: amount(b.monthlyLimit, 'budget limit', 1, MAX_BUDGET_MINOR),
        alertsOn: bool(b.alertsOn, 'budget alerts', true),
      },
    ];
  });

  const exportedAt = typeof raw.exportedAt === 'string' ? Date.parse(raw.exportedAt) : NaN;
  return {
    snapshot: {
      accounts,
      categories,
      transactions: transactions.sort((a, b) => b.date - a.date || b.createdAt - a.createdAt),
      transfers: transfers.sort((a, b) => b.date - a.date),
      budgets,
      overallBudget:
        raw.overallBudget == null ? null : amount(raw.overallBudget, 'overall budget', 1, MAX_BUDGET_MINOR),
      recurring,
    },
    // An unknown currency is ignored.
    currency: (CURRENCIES as readonly string[]).includes(raw.currency as string) ? (raw.currency as Currency) : null,
    exportedAt: Number.isNaN(exportedAt) ? null : exportedAt,
  };
}
