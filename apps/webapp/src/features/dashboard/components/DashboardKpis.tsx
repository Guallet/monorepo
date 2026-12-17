import { useAccounts, useAllTransactionsWithFilter } from '@guallet/api-react';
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

/**
 * The API reads range bounds as calendar dates in UTC, like the other
 * dashboard widgets send them, so send the day itself, not local midnight.
 */
const toApiDate = (date: dayjs.Dayjs | null) =>
  date ? new Date(date.format('YYYY-MM-DD')) : null;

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
  const {
    accounts,
    isLoading: accountsLoading,
    isError: accountsFailed,
  } = useAccounts();

  const start = startDate ? dayjs(startDate) : null;
  const end = endDate ? dayjs(endDate) : null;
  // Without both ends there is no previous period of the same length.
  const canCompare = start !== null && end !== null;
  const lengthInDays = start && end ? end.diff(start, 'day') + 1 : null;
  const previousStart =
    start && lengthInDays ? start.subtract(lengthInDays, 'day') : null;
  const previousEnd = start ? start.subtract(1, 'day') : null;

  const current = useAllTransactionsWithFilter({
    startDate: toApiDate(start),
    endDate: toApiDate(end),
  });
  const previous = useAllTransactionsWithFilter(
    {
      startDate: toApiDate(previousStart),
      endDate: toApiDate(previousEnd),
    },
    { enabled: canCompare },
  );
  const currentLoaded = current.isSuccess;
  // Compare only when both periods loaded: a failed request is not a period
  // with no transactions.
  const bothLoaded = canCompare && current.isSuccess && previous.isSuccess;
  const previousFailed = canCompare && previous.isError;
  const unavailable = t('screens.dashboard.kpis.unavailable', 'Unavailable');
  const loadFailed = t(
    'screens.dashboard.kpis.loadFailed',
    "Couldn't load this figure",
  );

  const money = (amount: number) =>
    Money.fromCurrencyCode({ amount, currencyCode: currency }).format();
  const percent = (value: number, signed = true) =>
    new Intl.NumberFormat(locale, {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: signed ? 'exceptZero' : 'auto',
    }).format(value);
  const change = (now: number, before: number) =>
    bothLoaded && before > 0 ? (now - before) / before : null;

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
  const savedRate = currentLoaded && now.income > 0 ? saved / now.income : null;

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
  const comparisonFailed = t(
    'screens.dashboard.kpis.comparisonFailed',
    "Couldn't load the previous period",
  );
  const changeNote = (value: number | null) =>
    current.isError
      ? loadFailed
      : previousFailed
        ? comparisonFailed
        : value === null
          ? undefined
          : vsPrevious;

  return (
    <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing="lg">
      <StatCard
        label={t('screens.dashboard.kpis.netWorth', 'Net worth')}
        value={accountsFailed ? unavailable : money(netWorth)}
        isLoading={accountsLoading}
        note={
          accountsFailed
            ? loadFailed
            : otherCurrencies > 0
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
        value={current.isError ? unavailable : money(now.income)}
        isLoading={current.isLoading}
        delta={incomeChange === null ? undefined : percent(incomeChange)}
        trend={trendOf(incomeChange, true)}
        note={changeNote(incomeChange)}
      />
      <StatCard
        label={t('screens.dashboard.kpis.spending', 'Spending')}
        value={current.isError ? unavailable : money(now.spending)}
        isLoading={current.isLoading}
        delta={spendingChange === null ? undefined : percent(spendingChange)}
        trend={trendOf(spendingChange, false)}
        note={changeNote(spendingChange)}
      />
      <StatCard
        label={t('screens.dashboard.kpis.saved', 'Saved')}
        value={current.isError ? unavailable : money(saved)}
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
          current.isError
            ? loadFailed
            : savedRate === null
              ? undefined
              : t('screens.dashboard.kpis.ofIncome', 'of income')
        }
      />
    </SimpleGrid>
  );
}
