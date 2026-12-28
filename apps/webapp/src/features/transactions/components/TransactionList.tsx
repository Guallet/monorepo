import type { Transaction } from '@guallet/api-react';
import { Box, Card, Group, Stack, Text } from '@mantine/core';
import { useTheme } from '@guallet/ui-react';
import { TransactionRow } from './TransactionRow';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { useLocale } from '@/i18n/useLocale';
import { sumMoney } from '@/utils/sumMoney';

interface TransactionListProps {
  transactions: Transaction[];
  onTransactionClicked?: (transaction: Transaction) => void;
  /**
   * The list is one page of a longer list: the first day may continue from
   * the previous page, and the last day onto the next. Those days hide their
   * total, which would only cover the rows on this page.
   */
  continuesFromPreviousPage?: boolean;
  continuesOnNextPage?: boolean;
}

/** Transactions grouped by day inside one card, newest first. */
export function TransactionList({
  transactions,
  onTransactionClicked,
  continuesFromPreviousPage = false,
  continuesOnNextPage = false,
}: Readonly<TransactionListProps>) {
  const { locale } = useLocale();
  const { colors } = useTheme();
  const currentYear = new Date().getUTCFullYear();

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

  const days = Object.entries(groupedTransactions).sort(
    ([dateA], [dateB]) => new Date(dateB).getTime() - new Date(dateA).getTime(),
  );

  if (days.length === 0) {
    return null;
  }

  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      {days.map(([date, dayTransactions], index) => {
        const day = new Date(date);
        const currencies = new Set(dayTransactions.map((t) => t.currency));
        const isPartialDay =
          (index === 0 && continuesFromPreviousPage) ||
          (index === days.length - 1 && continuesOnNextPage);
        const dayTotal =
          currencies.size === 1 && !isPartialDay
            ? sumMoney(
                dayTransactions.map((t) => t.amount),
                [...currencies][0],
              )
            : null;

        return (
          <Box
            component="section"
            key={date}
            style={{
              borderTop:
                index === 0
                  ? undefined
                  : `1px solid ${colors.surface.border.input}`,
            }}
          >
            <Group
              justify="space-between"
              wrap="nowrap"
              px={{ base: 'md', sm: 'lg' }}
              py={8}
              style={{
                background: colors.surface.background.page,
                borderBottom: `1px solid ${colors.surface.border.primary}`,
              }}
            >
              <Text component="h2" size="sm" fw={600} c="dimmed" m={0}>
                {day.toLocaleDateString(locale, {
                  // Transactions are grouped by UTC calendar day.
                  timeZone: 'UTC',
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year:
                    day.getUTCFullYear() === currentYear
                      ? undefined
                      : 'numeric',
                })}
              </Text>
              {dayTotal !== null && (
                <AmountLabel
                  amount={dayTotal.amount}
                  currencyCode={dayTotal.currency.code}
                  size="sm"
                  fw={600}
                  colored
                />
              )}
            </Group>
            <Stack gap={0}>
              {dayTransactions.map((transaction, rowIndex) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  showNotes
                  style={{
                    borderTop:
                      rowIndex === 0
                        ? undefined
                        : `1px solid ${colors.surface.border.primary}`,
                  }}
                  onClick={
                    onTransactionClicked
                      ? (selected: Transaction) =>
                          onTransactionClicked(selected)
                      : undefined
                  }
                />
              ))}
            </Stack>
          </Box>
        );
      })}
    </Card>
  );
}
