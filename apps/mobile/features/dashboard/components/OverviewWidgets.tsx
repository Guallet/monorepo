import { formatAccountCurrency } from '@/features/accounts/models/account';
import {
  formatBudgetCurrency,
  getBudgetMetrics,
  getBudgetMonth,
  getProgressColor,
} from '@/features/budgets/models';
import {
  cadenceLabel,
  signedMoney,
  summarise,
  yearlyEstimate,
} from '@/features/recurring/recurring';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { AccountTypeDto, RecurringPaymentType } from '@guallet/api-client';
import {
  useAccounts,
  useBudgets,
  useInfiniteTransactions,
  useSubscriptions,
  useTransactionInbox,
} from '@guallet/api-react';
import { ISO4217Currencies } from '@guallet/money';
import { useTheme } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { sortByCurrency } from '../utils/currencyTotals';
import { TransactionListItem } from './TransactionListItem';
import {
  DashboardWidget,
  formatWidgetAmount,
  WidgetRow,
  WidgetText,
} from './WidgetUi';

const MAX_ITEMS = 5;
const MAX_INBOX_ITEMS = 4;

function moreNote(total: number): string | undefined {
  if (total <= MAX_ITEMS) return undefined;
  return `${total - MAX_ITEMS} more`;
}

export function BudgetsWidget({ today }: Readonly<{ today: Date }>) {
  const { colors } = useTheme();
  const router = useRouter();
  const query = useBudgets(getBudgetMonth(today));
  const budgets = query.budgets
    .map((budget) => ({ budget, metrics: getBudgetMetrics(budget) }))
    .sort((a, b) => b.metrics.percent - a.metrics.percent);

  return (
    <DashboardWidget
      emptyMessage="No budgets yet. Create one to follow your spending."
      isEmpty={budgets.length === 0}
      note={moreNote(budgets.length)}
      onViewAll={() => router.navigate('/(protected)/(tabs)/budgets')}
      queries={[query]}
      title="Budgets"
    >
      {budgets.slice(0, MAX_ITEMS).map(({ budget, metrics }) => (
        <WidgetRow
          key={budget.id}
          amount={`${formatBudgetCurrency(metrics.spent, budget.currency)} of ${formatBudgetCurrency(metrics.amount, budget.currency)}`}
          detail={`${Math.round(metrics.percent)}% used this month`}
          label={budget.name}
          onPress={() => router.push(`/budgets/${budget.id}`)}
          progress={{
            color: getProgressColor(metrics, colors),
            value: metrics.percent / 100,
          }}
        />
      ))}
    </DashboardWidget>
  );
}

export function RecurringPaymentsWidget() {
  const router = useRouter();
  const { defaultCurrency } = useMobileUserPreferences();
  const { typography, colors } = useTheme();
  const query = useSubscriptions();
  const payments = query.subscriptions.filter(
    ({ type }) => type !== RecurringPaymentType.REGULAR_INCOME,
  );
  const totals = sortByCurrency(summarise(payments, true), defaultCurrency);
  // Largest first in each currency: amounts in different ones can't be
  // compared. Those in unsupported currencies go last.
  const sorted = totals.flatMap(({ currency }) =>
    payments
      .filter((item) => item.currency === currency)
      .sort((a, b) => yearlyEstimate(a).compareTo(yearlyEstimate(b))),
  );
  sorted.push(...payments.filter((item) => !sorted.includes(item)));

  return (
    <DashboardWidget
      emptyMessage="No recurring payments yet."
      isEmpty={payments.length === 0}
      note={moreNote(payments.length)}
      onViewAll={() => router.push('/recurring')}
      queries={[query]}
      title="Recurring payments"
    >
      {totals.map((total) => (
        <Text
          key={total.currency}
          style={{
            color: colors.text.primary,
            fontSize: typography.sizes.lg,
            fontVariant: ['tabular-nums'],
            fontWeight: '700',
          }}
        >
          {total.payments.abs().format({ locale: 'en-GB' })} a month
        </Text>
      ))}
      {sorted.slice(0, MAX_ITEMS).map((item) => {
        let amount = `${item.amount} ${item.currency}`;
        if (ISO4217Currencies[item.currency]) {
          amount = signedMoney(item).abs().format({ locale: 'en-GB' });
        }
        return (
          <WidgetRow
            key={item.id}
            amount={amount}
            detail={cadenceLabel(item.cadence)}
            label={item.name}
            onPress={() => router.push(`/recurring/${item.id}`)}
          />
        );
      })}
    </DashboardWidget>
  );
}

const CURRENT_ACCOUNT_LABELS: Partial<Record<AccountTypeDto, string>> = {
  [AccountTypeDto.CURRENT_ACCOUNT]: 'Current account',
  [AccountTypeDto.CREDIT_CARD]: 'Credit card',
};

export function CurrentAccountsWidget() {
  const { colors } = useTheme();
  const router = useRouter();
  const query = useAccounts();
  const accounts = query.accounts.filter(
    ({ type }) => CURRENT_ACCOUNT_LABELS[type],
  );

  return (
    <DashboardWidget
      emptyMessage="No current accounts or credit cards yet."
      isEmpty={accounts.length === 0}
      note={moreNote(accounts.length)}
      onViewAll={() => router.navigate('/(protected)/(tabs)/accounts')}
      queries={[query]}
      title="Current accounts"
    >
      {accounts.slice(0, MAX_ITEMS).map((account) => {
        let amountColor = colors.text.primary;
        if (account.balance.amount < 0) amountColor = colors.status.error;
        return (
          <WidgetRow
            key={account.id}
            amount={formatAccountCurrency(
              account.balance.amount,
              account.currency,
            )}
            amountColor={amountColor}
            detail={CURRENT_ACCOUNT_LABELS[account.type]}
            label={account.name}
            onPress={() => router.push(`/accounts/${account.id}`)}
          />
        );
      })}
    </DashboardWidget>
  );
}

export function RecentTransactionsWidget() {
  const router = useRouter();
  // The first page of the Transactions tab, so both share the request.
  const query = useInfiniteTransactions();

  return (
    <DashboardWidget
      emptyMessage="No transactions yet."
      isEmpty={query.transactions.length === 0}
      onViewAll={() => router.navigate('/(protected)/(tabs)/transactions')}
      queries={[query]}
      title="Recent transactions"
    >
      <View>
        {query.transactions.slice(0, MAX_ITEMS).map((transaction) => (
          <Pressable
            key={transaction.id}
            accessibilityRole="button"
            onPress={() => router.push(`/transactions/${transaction.id}`)}
          >
            <TransactionListItem transaction={transaction} />
          </Pressable>
        ))}
      </View>
    </DashboardWidget>
  );
}

/** Transactions without a category. */
export function TransactionInboxWidget() {
  const router = useRouter();
  const query = useTransactionInbox({ pageSize: MAX_INBOX_ITEMS });
  const total = query.metadata?.total ?? 0;
  let summary = `${total} transactions to categorise`;
  if (total === 1) summary = '1 transaction to categorise';

  return (
    <DashboardWidget
      emptyMessage="Everything is categorised."
      isEmpty={query.transactions.length === 0}
      onViewAll={() => router.navigate('/(protected)/(tabs)/transactions')}
      queries={[query]}
      title="Needs a category"
    >
      <WidgetText secondary>{summary}</WidgetText>
      {query.transactions.map((transaction) => (
        <WidgetRow
          key={transaction.id}
          amount={formatWidgetAmount(transaction.amount, transaction.currency)}
          label={transaction.description?.trim() || 'Unknown transaction'}
          onPress={() => router.push(`/transactions/${transaction.id}`)}
        />
      ))}
    </DashboardWidget>
  );
}
