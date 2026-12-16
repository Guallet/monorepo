import type { Transaction } from '@guallet/api-react';
import { Stack } from '@mantine/core';
import { TransactionRow } from './TransactionRow';
import { AppSection } from '@/components/Cards/AppSection';
import { useLocale } from '@/i18n/useLocale';

interface TransactionListProps {
  transactions: Transaction[];
  onTransactionClicked?: (transaction: Transaction) => void;
}

export function TransactionList({
  transactions,
  onTransactionClicked,
}: Readonly<TransactionListProps>) {
  const { locale } = useLocale();

  // Group the transactions by date
  const groupedTransactions = transactions.reduce(
    (acc, transaction) => {
      const date = transaction.date.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(transaction);
      return acc;
    },
    {} as Record<string, Transaction[]>,
  );

  return (
    <Stack>
      {Object.entries(groupedTransactions)
        .sort(
          ([dateA], [dateB]) =>
            new Date(dateB).getTime() - new Date(dateA).getTime(),
        )
        .map(([date, transactions]) => {
          return (
            <AppSection
              key={date}
              title={new Date(date).toLocaleDateString(locale, {
                // Transactions are grouped by UTC calendar day.
                timeZone: 'UTC',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
              itemPadding="0"
            >
              <Stack gap={0}>
                {transactions.map((transaction) => (
                  <TransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    avatarType={'account'}
                    showNotes
                    onClick={(transaction: Transaction) => {
                      onTransactionClicked?.(transaction);
                    }}
                  />
                ))}
              </Stack>
            </AppSection>
          );
        })}
    </Stack>
  );
}
