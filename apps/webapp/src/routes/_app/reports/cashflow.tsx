import { Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { YearPickerInput } from '@mantine/dates';
import { createFileRoute } from '@tanstack/react-router';
import { ReportFilters } from '@/features/reports/components/ReportFilters';
import { CashFlowTables } from '@/features/reports/CashFlow/CashFlowTables';
import {
  getYearPickerValue,
  serializeCashflowDateRange,
  updateCashflowYearSearch,
} from '@/features/reports/cashflowSearch';

import { z } from 'zod';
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
        cashflowData && <CashFlowTables rows={cashflowData.data} />
      )}
    </BaseScreen>
  );
}
