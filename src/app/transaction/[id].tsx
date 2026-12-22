import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AmountText } from '@/components/AmountText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useAccountName, useCategoryName } from '@/lib/categories';
import { useDateFormat } from '@/lib/dates';
import { useFormatter } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Txt variant="label" color="muted">
        {label}
      </Txt>
      <Txt weight="medium">{value}</Txt>
    </View>
  );
}

/** One transaction: its details, Edit and Delete. A transfer's fee is changed through its transfer instead. */
export default function TransactionDetail() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const format = useDateFormat();
  const f = useFormatter();
  const categoryName = useCategoryName();
  const accountName = useAccountName();
  const { id } = useLocalSearchParams<{ id: string }>();

  const transaction = useData((s) => s.transactions.find((tx) => tx.id === id));
  const category = useData((s) => s.categories.find((c) => c.id === transaction?.categoryId));
  const account = useData((s) => s.accounts.find((a) => a.id === transaction?.accountId));
  const rule = useData((s) => s.recurring.find((r) => r.id === transaction?.recurringId));
  const removeTransaction = useData((s) => s.removeTransaction);
  const [confirming, setConfirming] = useState(false);

  if (!transaction) {
    return (
      <Screen>
        <Header back title={t('detail.title')} />
      </Screen>
    );
  }

  const isIncome = transaction.type === 'income';
  const isFee = transaction.transferId != null;
  const kind = isIncome && !category ? t('add.income') : categoryName(category);
  const deleteBody = isIncome
    ? t('detail.deleteBodyIncome', { amount: f.inline(transaction.amount), account: accountName(account) })
    : t('detail.deleteBodyExpense', {
        amount: f.inline(transaction.amount),
        account: accountName(account),
        category: kind,
      });

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        isFee ? (
          <Button
            label={t('detail.openTransfer')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/transfer', params: { id: transaction.transferId! } })}
          />
        ) : (
          <Button
            label={t('detail.edit')}
            onPress={() => router.push({ pathname: '/add', params: { id: transaction.id } })}
          />
        )
      }>
      <Header
        back
        title={t('detail.title')}
        action={
          isFee ? null : (
            <IconButton icon="trash" label={t('detail.delete')} tint={colors.warn} onPress={() => setConfirming(true)} />
          )
        }
      />

      <View style={styles.hero}>
        {category ? (
          <CategoryChip color={category.color} icon={category.icon} />
        ) : (
          <CategoryChip color={isIncome ? 'income' : 'none'} icon={isIncome ? 'salary' : 'other'} />
        )}
        <Txt weight="medium" color="muted">
          {transaction.note.trim() || kind}
        </Txt>
        <AmountText
          amount={isIncome ? transaction.amount : -transaction.amount}
          income={isIncome}
          sign="always"
          size="large"
        />
      </View>

      <Card padding={0} style={styles.card}>
        <Row label={t('detail.category')} value={kind} />
        <Row label={t('detail.account')} value={accountName(account)} />
        <Row label={t('detail.date')} value={`${format.fullDate(transaction.date)} · ${format.time(transaction.date)}`} />
        {transaction.note.trim() ? <Row label={t('detail.note')} value={transaction.note.trim()} /> : null}
        {rule ? <Row label={t('detail.repeats')} value={t(`recurring.${rule.frequency}`)} /> : null}
      </Card>

      {isFee ? (
        <Txt variant="label" color="muted" align="center">
          {t('detail.feeNote')}
        </Txt>
      ) : null}

      <ConfirmSheet
        visible={confirming}
        title={t('detail.deleteTitle')}
        body={deleteBody}
        onClose={() => setConfirming(false)}
        actions={[
          {
            label: t('detail.delete'),
            variant: 'danger',
            onPress: () => {
              removeTransaction(transaction.id);
              goBack();
            },
          },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  card: { paddingHorizontal: 16, paddingVertical: 4 },
  row: { gap: 2, paddingVertical: 12 },
});
