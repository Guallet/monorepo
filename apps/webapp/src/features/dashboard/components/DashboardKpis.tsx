import {
  ownedPropertyValues,
  useAccounts,
  useProperties,
  useTransactionTotals,
} from '@guallet/api-react';
import type { TransactionTotalsDto } from '@guallet/api-client';
import { Money } from '@guallet/money';
import { SimpleGrid } from '@mantine/core';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { useLocale } from '@/i18n/useLocale';
import { StatCard, StatTrend } from './StatCard';
import { isUnavailable } from '@/utils/isUnavailable';
import { isSameCurrency, sumMoney } from '@/utils/sumMoney';

interface DashboardKpisProps {
  startDate: string | null;
  endDate: string | null;
}

type Totals = { income: number; spending: number };

/** The client sends a date as its local calendar day, the day picked. */
const toApiDate = (date: dayjs.Dayjs | null) => (date ? date.toDate() : null);

function totalsFor(totals: TransactionTotalsDto[], currency: string): Totals {
  const match = totals.find((t) => t.currency === currency);
  return { income: match?.income ?? 0, spending: match?.spending ?? 0 };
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
  const accountsQuery = useAccounts();
  const { accounts } = accountsQuery;
  const propertiesQuery = useProperties();
  const { properties } = propertiesQuery;
  // Part of the net worth is not a net worth.
  const netWorthFailed =
    isUnavailable(accountsQuery) || isUnavailable(propertiesQuery);

  const start = startDate ? dayjs(startDate) : null;
  const end = endDate ? dayjs(endDate) : null;
  // Without both ends there is no previous period of the same length.
  const canCompare = start !== null && end !== null;
  const lengthInDays = start && end ? end.diff(start, 'day') + 1 : null;
  const previousStart =
    start && lengthInDays ? start.subtract(lengthInDays, 'day') : null;
  const previousEnd = start ? start.subtract(1, 'day') : null;

  const current = useTransactionTotals({
    startDate: toApiDate(start),
    endDate: toApiDate(end),
  });
  const previous = useTransactionTotals(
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

  const inCurrency = (item: { currency: string }) =>
    isSameCurrency(item.currency, currency);
  const propertyValues = ownedPropertyValues(properties);
  const accountsInCurrency = accounts.filter(inCurrency);
  const propertiesInCurrency = propertyValues.filter(inCurrency);
  const otherCurrencies = new Set(
    [...accounts, ...propertyValues]
      .filter((item) => !inCurrency(item))
      .map((item) => item.currency.toUpperCase()),
  ).size;
  const accountCount = t('screens.dashboard.kpis.accountCount', {
    count: accountsInCurrency.length,
    defaultValue_one: '{{count}} account',
    defaultValue_other: '{{count}} accounts',
  });
  const netWorthSources =
    propertiesInCurrency.length === 0
      ? accountCount
      : t(
          'screens.dashboard.kpis.accountsAndProperties',
          '{{accounts}}, {{properties}}',
          {
            accounts: accountCount,
            properties: t('screens.dashboard.kpis.propertyCount', {
              count: propertiesInCurrency.length,
              defaultValue_one: '{{count}} property',
              defaultValue_other: '{{count}} properties',
            }),
          },
        );

  const now = totalsFor(current.totals, currency);
  const before = totalsFor(previous.totals, currency);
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
        value={
          netWorthFailed
            ? unavailable
            : sumMoney(
                [
                  ...accountsInCurrency.map((a) => Number(a.balance.amount)),
                  ...propertiesInCurrency.map(({ amount }) => amount),
                ],
                currency,
              ).format()
        }
        isLoading={accountsQuery.isLoading || propertiesQuery.isLoading}
        note={
          netWorthFailed
            ? loadFailed
            : otherCurrencies > 0
              ? t('screens.dashboard.kpis.netWorthMoreCurrencies', {
                  count: otherCurrencies,
                  defaultValue_one: 'Plus {{count}} other currency',
                  defaultValue_other: 'Plus {{count}} other currencies',
                })
              : netWorthSources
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
