import { CATEGORY_ICONS, type CategoryIconName } from '@/components/Icon';
import {
  INCOME_SEED_KEYS,
  type Budget,
  type Category,
  type Frequency,
  type Recurring,
  type SeedKey,
  type Snapshot,
  type Transaction,
  type TransactionType,
} from '@/db/types';
import { CURRENCIES, type Currency } from '@/stores/settings';
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/theme/tokens';

const APP_ID = 'personal-expense-manager';
const FORMAT_VERSION = 1;

export type Backup = { snapshot: Snapshot; currency: Currency | null };

export function buildBackup(snapshot: Snapshot, currency: Currency | null, now: number = Date.now()): string {
  return JSON.stringify(
    { app: APP_ID, version: FORMAT_VERSION, exportedAt: new Date(now).toISOString(), currency, ...snapshot },
    null,
    2,
  );
}

const TYPES: readonly string[] = ['expense', 'income'];
const FREQUENCIES: readonly string[] = ['weekly', 'monthly', 'yearly'];
const SEED_KEYS: readonly string[] = [...CATEGORY_COLOR_KEYS, ...INCOME_SEED_KEYS];

function fail(what: string): never {
  throw new Error(`Invalid backup: ${what}`);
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

function amount(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) fail(what);
  return value as number;
}

function date(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || Number.isNaN(new Date(value).getTime())) fail(what);
  return value as number;
}

function oneOf<T extends string>(value: unknown, allowed: readonly string[], what: string): T {
  if (typeof value !== 'string' || !allowed.includes(value)) fail(what);
  return value as T;
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || value.length > 500) fail(what);
  return value as string;
}

/**
 * Reads a backup file's text. Every field is checked, because the file comes from
 * outside the app. Throws when the file is not a usable backup.
 */
export function parseBackup(json: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    fail('not JSON');
  }
  if (!isRecord(raw) || raw.app !== APP_ID) fail('not a backup of this app');
  if (raw.version !== FORMAT_VERSION) fail('unsupported version');

  const seen = new Set<string>();
  const unique = (value: unknown, what: string): string => {
    const key = id(value, what);
    if (seen.has(key)) fail(`duplicate ${what}`);
    seen.add(key);
    return key;
  };

  const categories: Category[] = list(raw.categories, 'categories').map((c, index) => ({
    id: unique(c.id, 'category id'),
    // Backups made before income categories existed have no kind.
    kind: c.kind === undefined ? 'expense' : oneOf<TransactionType>(c.kind, TYPES, 'category kind'),
    name: c.name == null ? null : text(c.name, 'category name'),
    seedKey: c.seedKey == null ? null : oneOf<SeedKey>(c.seedKey, SEED_KEYS, 'category seed'),
    color: oneOf<CategoryColorKey>(c.color, CATEGORY_COLOR_KEYS, 'category colour'),
    icon: oneOf<CategoryIconName>(c.icon, CATEGORY_ICONS, 'category icon'),
    sortOrder: typeof c.sortOrder === 'number' && Number.isSafeInteger(c.sortOrder) ? c.sortOrder : index,
  }));
  for (const c of categories) if (c.name == null && c.seedKey == null) fail('category without a name');
  const categoryIds = new Set(categories.map((c) => c.id));
  // A reference to a category that is not in the file becomes "uncategorised".
  const categoryRef = (value: unknown): string | null =>
    typeof value === 'string' && categoryIds.has(value) ? value : null;

  const transactions: Transaction[] = list(raw.transactions, 'transactions').map((t) => ({
    id: unique(t.id, 'transaction id'),
    type: oneOf<TransactionType>(t.type, TYPES, 'transaction type'),
    amount: amount(t.amount, 'transaction amount'),
    categoryId: categoryRef(t.categoryId),
    note: text(t.note ?? '', 'transaction note'),
    date: date(t.date, 'transaction date'),
  }));

  const budgeted = new Set<string>();
  const budgets: Budget[] = list(raw.budgets, 'budgets').flatMap((b) => {
    const categoryId = categoryRef(b.categoryId);
    if (categoryId == null || budgeted.has(categoryId)) return [];
    budgeted.add(categoryId);
    return [{ categoryId, monthlyLimit: amount(b.monthlyLimit, 'budget limit') }];
  });

  const recurring: Recurring[] = list(raw.recurring ?? [], 'recurring').map((r) => ({
    id: unique(r.id, 'recurring id'),
    type: oneOf<TransactionType>(r.type, TYPES, 'recurring type'),
    amount: amount(r.amount, 'recurring amount'),
    categoryId: categoryRef(r.categoryId),
    note: text(r.note ?? '', 'recurring note'),
    frequency: oneOf<Frequency>(r.frequency, FREQUENCIES, 'recurring frequency'),
    startDate: date(r.startDate, 'recurring start'),
    runs: amount(r.runs, 'recurring runs'),
  }));

  return {
    snapshot: {
      categories,
      transactions: transactions.sort((a, b) => b.date - a.date),
      budgets,
      overallBudget: raw.overallBudget == null ? null : amount(raw.overallBudget, 'overall budget'),
      recurring,
    },
    currency: (CURRENCIES as readonly string[]).includes(raw.currency as string) ? (raw.currency as Currency) : null,
  };
}
