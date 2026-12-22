import type { CategoryIconName } from '@/components/Icon';
import type { CategoryColorKey } from '@/theme/tokens';

export type TransactionType = 'expense' | 'income';

export const ACCOUNT_KINDS = ['cash', 'bank', 'instapay', 'wallet'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/** Only bank cards and mobile wallets may store the last 4 digits (never a full card number). */
export function supportsLast4(kind: AccountKind): boolean {
  return kind === 'bank' || kind === 'wallet';
}

/** Translation keys of the starter accounts. Their names follow the app language until renamed. */
export const ACCOUNT_SEED_KEYS = ['cash', 'bank', 'instapay', 'wallet'] as const;
export type AccountSeedKey = (typeof ACCOUNT_SEED_KEYS)[number];

/** A money account: cash, a bank card, InstaPay or a mobile wallet. */
export type Account = {
  id: string;
  /** Custom name. null means "use the translated seed name". */
  name: string | null;
  seedKey: AccountSeedKey | null;
  kind: AccountKind;
  /** Exactly 4 digits, bank cards and wallets only. */
  last4: string | null;
  /** Minor units; may be negative (an overdrawn card). */
  openingBalance: number;
  /** Counted in the total balance on Home and Accounts. */
  includeInTotal: boolean;
  sortOrder: number;
  /** Hidden from pickers and totals; existing transactions stay. */
  archived: boolean;
};

export type Transaction = {
  id: string;
  type: TransactionType;
  /** Minor units (cents), always positive. */
  amount: number;
  /** null when the category was deleted ("Other") or not set. */
  categoryId: string | null;
  accountId: string;
  note: string;
  /** Epoch milliseconds. */
  date: number;
  /** When it was saved (epoch ms); tells entries typed today from repeats added by the app. */
  createdAt: number;
  /** The repeating rule that added it, if any. */
  recurringId: string | null;
  /** Set on the Bills expense that records a transfer's fee. */
  transferId: string | null;
};

/** Money moved between two accounts. Not spending; a non-zero fee is recorded as a linked Bills expense. */
export type Transfer = {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  /** Minor units, above 0. */
  amount: number;
  /** Minor units, 0 for no fee. */
  fee: number;
  note: string;
  date: number;
};

/** Starter expense categories, in display order. */
export const EXPENSE_SEED_KEYS = [
  'food',
  'groceries',
  'transport',
  'bills',
  'phone',
  'health',
  'education',
  'entertainment',
  'rent',
  'gameya',
  'charity',
] as const;
/** Starter income categories, in display order. */
export const INCOME_SEED_KEYS = ['salary', 'freelance', 'gift', 'other_income'] as const;
export type SeedKey = (typeof EXPENSE_SEED_KEYS)[number] | (typeof INCOME_SEED_KEYS)[number];

/** Transfer fees are recorded as an expense in this category. */
export const BILLS_SEED: SeedKey = 'bills';
/** Income moved out of a deleted income category goes here. */
export const OTHER_INCOME_SEED: SeedKey = 'other_income';

export type Category = {
  id: string;
  /** Expense categories are offered for expenses, income categories for income. */
  kind: TransactionType;
  /** Custom name. null means "use the translated seed name". */
  name: string | null;
  /** Set for the starter categories; their name follows the app language until renamed. */
  seedKey: SeedKey | null;
  color: CategoryColorKey;
  icon: CategoryIconName;
  sortOrder: number;
};

export type Budget = {
  categoryId: string;
  /** Minor units per month. */
  monthlyLimit: number;
  /** Notify at 80% and 100% (the app-wide Budget alerts switch must be on too). */
  alertsOn: boolean;
};

export type Frequency = 'weekly' | 'monthly' | 'yearly';

/** A transaction that is added again automatically every week, month or year. */
export type Recurring = {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  accountId: string;
  note: string;
  frequency: Frequency;
  /** Epoch milliseconds of the first occurrence. Later ones are counted from it. */
  startDate: number;
  /** How many occurrences have already been added as transactions. */
  runs: number;
};

/** What the Add screen saves. */
export type NewTransaction = Pick<Transaction, 'type' | 'amount' | 'categoryId' | 'accountId' | 'note' | 'date'>;
export type NewRecurring = Omit<Recurring, 'id'>;
export type NewTransfer = Omit<Transfer, 'id'>;
export type AccountInput = Pick<Account, 'name' | 'kind' | 'last4' | 'includeInTotal'>;
export type CategoryInput = Pick<Category, 'name' | 'color' | 'icon'>;
/** `kind` is fixed when a category is created. */
export type NewCategory = CategoryInput & Pick<Category, 'kind'>;

/** What happens to a deleted category's transactions. */
export type CategoryDeleteMode = 'move' | 'deleteTransactions';

/** Why an account could not be deleted or archived. */
export type AccountChangeResult = 'ok' | 'inUse' | 'lastActive';

/** Everything the app stores, as written to a backup file. */
export type Snapshot = {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  transfers: Transfer[];
  budgets: Budget[];
  overallBudget: number | null;
  recurring: Recurring[];
};

/** Largest amount one transaction can hold: 7 whole digits and 2 decimals. */
export const MAX_AMOUNT_MINOR = 999_999_999;
/** Budget limits go up to 10 whole digits. */
export const MAX_BUDGET_MINOR = 999_999_999_999;
export const NOTE_MAX_LENGTH = 200;
export const NAME_MAX_LENGTH = 40;
