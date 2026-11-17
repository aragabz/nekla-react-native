import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import type { Category, Transaction } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';

import { AmountText } from './AmountText';
import { CategoryChip } from './CategoryChip';
import { ListRow } from './ListRow';

type TransactionRowProps = {
  transaction: Transaction;
  /** The transaction's category, if it still exists. */
  category: Category | undefined;
};

/** Category chip, title, "Category · time", amount. Tapping opens the transaction for editing. */
export function TransactionRow({ transaction, category }: TransactionRowProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const categoryName = useCategoryName();
  const format = useDateFormat();

  const isIncome = transaction.type === 'income';
  // Income without a category reads as "Income" instead of "Uncategorised".
  const kind = isIncome && !category ? t('add.income') : categoryName(category);
  const title = transaction.note.trim() || kind;

  return (
    <ListRow
      onPress={() => router.push({ pathname: '/add', params: { id: transaction.id } })}
      leading={
        category ? (
          <CategoryChip color={category.color} icon={category.icon} />
        ) : isIncome ? (
          <CategoryChip color="income" icon="coins" />
        ) : (
          <CategoryChip color="none" icon="tag" />
        )
      }
      title={title}
      subtitle={`${kind} · ${format.time(transaction.date)}`}
      trailing={<AmountText amount={transaction.amount} income={isIncome} decimals="always" />}
    />
  );
}
