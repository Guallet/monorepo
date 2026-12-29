import { Money } from '@guallet/money';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { Card, Table, Text, useMantineTheme } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { YearPickerInput } from '@mantine/dates';
import { createFileRoute } from '@tanstack/react-router';
import { ReportFilters } from '@/features/reports/components/ReportFilters';
import { CashFlowRow } from '@/features/reports/CashFlow/CashFlowCategoryRow';
import {
  getYearPickerValue,
  serializeCashflowDateRange,
  updateCashflowYearSearch,
} from '@/features/reports/cashflowSearch';

import { z } from 'zod';
import { CashflowDataDto } from '@guallet/api-client';
import {
  useAccounts,
  useCategories,
  useCashflowReports,
} from '@guallet/api-react';
const pageSearchSchema = z.object({
  year: z.number().int().catch(new Date().getUTCFullYear()),
  accounts: z.array(z.string()).optional(),
  categories: z.array(z.string()).optional(),
  startDate: z.iso.datetime().optional(),
  endDate: z.iso.datetime().optional(),
});

export const Route = createFileRoute('/_app/reports/cashflow')({
  component: CashFlowPage,
  validateSearch: pageSearchSchema,
});

export function CashFlowPage() {
  const { t } = useTranslation();
  const {
    year,
    accounts: accountIds = [],
    categories: categoryIds = [],
    startDate,
    endDate,
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const selectedStartDate = startDate ? new Date(startDate) : null;
  selectedStartDate?.setHours(0, 0, 0, 0);
  const dateRange =
    selectedStartDate && endDate
      ? { startDate: selectedStartDate, endDate: new Date(endDate) }
      : null;

  const { accounts } = useAccounts();
  const { categories, isLoading: categoriesLoading } = useCategories();
  const { cashflowData, isLoading: reportLoading } = useCashflowReports({
    year,
    accounts: accountIds,
    categories: categoryIds,
    startDate: dateRange?.startDate,
    endDate: dateRange?.endDate,
  });

  return (
    <BaseScreen
      isLoading={categoriesLoading}
      eyebrow={t('screens.reports.eyebrow', 'Reports')}
      title={t('screens.reports.cashflow.title', 'Cash flow')}
      actions={
        <YearPickerInput
          aria-label={t('screens.reports.cashflow.year', 'Year')}
          w={120}
          value={getYearPickerValue(year)}
          onChange={(value) => {
            if (value) {
              void navigate({
                search: (previous) => updateCashflowYearSearch(previous, value),
              });
            }
          }}
        />
      }
    >
      <ReportFilters
        accounts={accounts}
        categories={categories}
        selectedAccounts={accountIds}
        selectedCategories={categoryIds}
        dateRange={dateRange}
        onFiltersUpdate={(filters) =>
          navigate({
            search: (previous) => ({
              ...previous,
              accounts: filters.selectedAccounts.length
                ? filters.selectedAccounts
                : undefined,
              categories: filters.selectedCategories.length
                ? filters.selectedCategories
                : undefined,
              ...serializeCashflowDateRange(filters.dateRange),
            }),
          })
        }
      />
      {reportLoading ? (
        <Text c="dimmed">{t('common.loading', 'Loading…')}</Text>
      ) : (
        cashflowData && <CashFlowTable reportData={cashflowData} />
      )}
    </BaseScreen>
  );
}

interface CashFlowTableProps {
  reportData: CashflowDataDto;
}

function CashFlowTable({ reportData }: CashFlowTableProps) {
  const { t } = useTranslation();
  const theme = useMantineTheme();
  const currency = useDefaultCurrency();

  const rows = reportData.data.map((row) => (
    <CashFlowRow key={row.categoryId} row={row} />
  ));

  const rootCategoriesData = reportData.data.filter((x) => x.isParent);
  const totalRow = (
    <Table.Tr
      key="totalRow"
      style={{
        fontWeight: 'bold',
        backgroundColor: theme.colors.gray[5],
        color: 'white',
      }}
    >
      <Table.Td>{t('screens.reports.cashflow.total', 'Total')}</Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[0]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[1]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[2]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[3]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[4]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[5]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[6]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[7]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[8]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[9]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[10]),
          currency,
        )}
      </Table.Td>
      <Table.Td>
        {getArraySum(
          rootCategoriesData.map((x) => x.values[11]),
          currency,
        )}
      </Table.Td>
    </Table.Tr>
  );

  return (
    <Card padding={0} miw={0}>
      <Table.ScrollContainer minWidth={960} type="native">
        <Table highlightOnHover className="gu-money" fz="sm">
          <CashFlowHeadRow />
          <Table.Tbody>{[...rows, totalRow]}</Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Card>
  );
}

function getArraySum(array: string[], currency: string): string {
  let sum = 0;
  for (let i = 0; i < array.length; i++) {
    sum += Number(array[i]);
  }
  return Money.fromCurrencyCode({
    amount: sum,
    currencyCode: currency,
  }).format();
}

function CashFlowHeadRow() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const formatter = new Intl.DateTimeFormat(locale, { month: 'short' });
  const months = Array.from({ length: 12 }, (_, month) =>
    formatter.format(new Date(2026, month, 1)),
  );

  return (
    <Table.Thead>
      <Table.Tr>
        <Table.Th>
          {t('screens.reports.cashflow.category', 'Category')}
        </Table.Th>
        {months.map((month) => (
          <Table.Th key={month}>{month}</Table.Th>
        ))}
      </Table.Tr>
    </Table.Thead>
  );
}
