import type { CategoryIconName } from '@/components/Icon';
import type { CategoryColorKey } from '@/theme/tokens';

export type TransactionType = 'expense' | 'income';

export type Transaction = {
  id: string;
  type: TransactionType;
  /** Minor units (cents), always positive. */
  amount: number;
  /** null when the category was deleted ("Uncategorised") or not set. */
  categoryId: string | null;
  note: string;
  /** Epoch milliseconds. */
  date: number;
};

/** Translation keys of the starter income categories. */
export const INCOME_SEED_KEYS = ['salary', 'freelance', 'gifts'] as const;
export type SeedKey = CategoryColorKey | (typeof INCOME_SEED_KEYS)[number];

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
};

export type Frequency = 'weekly' | 'monthly' | 'yearly';

/** A transaction that is added again automatically every week, month or year. */
export type Recurring = {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  note: string;
  frequency: Frequency;
  /** Epoch milliseconds of the first occurrence. Later ones are counted from it. */
  startDate: number;
  /** How many occurrences have already been added as transactions. */
  runs: number;
};

export type NewTransaction = Omit<Transaction, 'id'>;
export type NewRecurring = Omit<Recurring, 'id'>;
export type CategoryInput = Pick<Category, 'name' | 'color' | 'icon'>;
/** `kind` is fixed when a category is created. */
export type NewCategory = CategoryInput & Pick<Category, 'kind'>;

/** Everything the app stores, as written to a backup file. */
export type Snapshot = {
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  overallBudget: number | null;
  recurring: Recurring[];
};
