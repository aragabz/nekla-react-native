import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import type { Account, Category, Transaction } from '@/db/types';
import { useAccountName, useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';

import { AmountText } from './AmountText';
import { CategoryChip } from './CategoryChip';
import { ListRow } from './ListRow';

type TransactionRowProps = {
  transaction: Transaction;
  /** The transaction's category, if it still exists. */
  category: Category | undefined;
  account: Account | undefined;
  /** Row details end with the time (day lists) or a relative day (Home). */
  when?: 'time' | 'day';
};

/** Category chip, title, "Category · Account · time", signed amount. Tapping opens the transaction. */
export function TransactionRow({ transaction, category, account, when = 'time' }: TransactionRowProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const categoryName = useCategoryName();
  const accountName = useAccountName();
  const format = useDateFormat();
  const isIncome = transaction.type === 'income';
  // Income without a category reads as "Income" instead of "Other".
  const kind = isIncome && !category ? t('add.income') : categoryName(category);
  const title = transaction.note.trim() || kind;
  const moment = when === 'time' ? format.time(transaction.date) : format.relativeDay(transaction.date);

  return (
    <ListRow
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: transaction.id } })}
      leading={
        category ? (
          <CategoryChip color={category.color} icon={category.icon} />
        ) : isIncome ? (
          <CategoryChip color="income" icon="salary" />
        ) : (
          <CategoryChip color="none" icon="other" />
        )
      }
      title={title}
      subtitle={[kind, accountName(account), moment].join(' · ')}
      trailing={<AmountText amount={isIncome ? transaction.amount : -transaction.amount} income={isIncome} sign="always" />}
    />
  );
}
