import { useAccounts, useTransactionsWithFilter } from '@guallet/api-react';
import { Money } from '@guallet/money';
import { SimpleGrid } from '@mantine/core';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { useLocale } from '@/i18n/useLocale';
import { StatCard, StatTrend } from './StatCard';

interface DashboardKpisProps {
  startDate: string | null;
  endDate: string | null;
}

type Totals = { income: number; spending: number };

function totalsFor(
  transactions: { amount: number; currency: string }[],
  currency: string,
): Totals {
  return transactions
    .filter((t) => t.currency === currency)
    .reduce(
      (acc, t) =>
        t.amount > 0
          ? { ...acc, income: acc.income + t.amount }
          : { ...acc, spending: acc.spending - t.amount },
      { income: 0, spending: 0 },
    );
}

/**
 * The dashboard's headline row: net worth, income, spending and the amount
 * saved for the selected period, with changes against the previous period of
 * the same length. Figures use the user's default currency.
 */
export function DashboardKpis({
  startDate,
  endDate,
}: Readonly<DashboardKpisProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const currency = useDefaultCurrency();
  const { accounts, isLoading: accountsLoading } = useAccounts();

  const start = startDate ? dayjs(startDate) : null;
  const end = endDate ? dayjs(endDate) : null;
  const lengthInDays = start && end ? end.diff(start, 'day') + 1 : null;
  const previousStart =
    start && lengthInDays ? start.subtract(lengthInDays, 'day') : null;
  const previousEnd = start ? start.subtract(1, 'day') : null;

  const current = useTransactionsWithFilter({
    page: 1,
    pageSize: 1000,
    startDate: start?.toDate() ?? null,
    endDate: end?.toDate() ?? null,
  });
  const previous = useTransactionsWithFilter({
    page: 1,
    pageSize: 1000,
    startDate: previousStart?.toDate() ?? null,
    endDate: previousEnd?.toDate() ?? null,
  });

  const money = (amount: number) =>
    Money.fromCurrencyCode({ amount, currencyCode: currency }).format();
  const percent = (value: number, signed = true) =>
    new Intl.NumberFormat(locale, {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: signed ? 'exceptZero' : 'auto',
    }).format(value);
  const change = (now: number, before: number) =>
    before > 0 ? (now - before) / before : null;

  const accountsInCurrency = accounts.filter((a) => a.currency === currency);
  const netWorth = accountsInCurrency.reduce(
    (sum, a) => sum + Number(a.balance.amount),
    0,
  );
  const otherCurrencies = new Set(
    accounts.filter((a) => a.currency !== currency).map((a) => a.currency),
  ).size;

  const now = totalsFor(current.transactions, currency);
  const before = totalsFor(previous.transactions, currency);
  const saved = now.income - now.spending;
  const savedRate = now.income > 0 ? saved / now.income : null;

  const incomeChange = change(now.income, before.income);
  const spendingChange = change(now.spending, before.spending);

  const trendOf = (value: number | null, higherIsBetter: boolean): StatTrend =>
    value === null || value === 0
      ? 'neutral'
      : value > 0 === higherIsBetter
        ? 'positive'
        : 'negative';

  const vsPrevious = t(
    'screens.dashboard.kpis.vsPrevious',
    'vs previous period',
  );

  return (
    <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing="lg">
      <StatCard
        label={t('screens.dashboard.kpis.netWorth', 'Net worth')}
        value={money(netWorth)}
        isLoading={accountsLoading}
        note={
          otherCurrencies > 0
            ? t('screens.dashboard.kpis.netWorthOtherCurrencies', {
                count: otherCurrencies,
                defaultValue_one: 'Plus accounts in {{count}} other currency',
                defaultValue_other:
                  'Plus accounts in {{count}} other currencies',
              })
            : t('screens.dashboard.kpis.netWorthAccounts', {
                count: accountsInCurrency.length,
                defaultValue_one: 'Across {{count}} account',
                defaultValue_other: 'Across {{count}} accounts',
              })
        }
      />
      <StatCard
        label={t('screens.dashboard.kpis.income', 'Income')}
        value={money(now.income)}
        isLoading={current.isLoading}
        delta={incomeChange === null ? undefined : percent(incomeChange)}
        trend={trendOf(incomeChange, true)}
        note={incomeChange === null ? undefined : vsPrevious}
      />
      <StatCard
        label={t('screens.dashboard.kpis.spending', 'Spending')}
        value={money(now.spending)}
        isLoading={current.isLoading}
        delta={spendingChange === null ? undefined : percent(spendingChange)}
        trend={trendOf(spendingChange, false)}
        note={spendingChange === null ? undefined : vsPrevious}
      />
      <StatCard
        label={t('screens.dashboard.kpis.saved', 'Saved')}
        value={money(saved)}
        isLoading={current.isLoading}
        delta={savedRate === null ? undefined : percent(savedRate, false)}
        trend={
          savedRate === null
            ? 'neutral'
            : savedRate >= 0
              ? 'positive'
              : 'negative'
        }
        note={
          savedRate === null
            ? undefined
            : t('screens.dashboard.kpis.ofIncome', 'of income')
        }
      />
    </SimpleGrid>
  );
}
