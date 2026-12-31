import type { CategoryDataRowDto } from '@guallet/api-client';
import {
  Card,
  Stack,
  Table,
  Text,
  Title,
  useMantineTheme,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { useLocale } from '@/i18n/useLocale';
import {
  type CashFlowCurrency,
  formatCashFlowAmount,
  getCashFlowCurrencies,
} from '../models/cashFlow';
import { CashFlowRow } from './CashFlowCategoryRow';

interface CashFlowTablesProps {
  rows: CategoryDataRowDto[];
}

export function CashFlowTables({ rows }: Readonly<CashFlowTablesProps>) {
  const { t } = useTranslation();
  const currencies = getCashFlowCurrencies(rows, useDefaultCurrency());

  if (currencies.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t(
          'screens.reports.cashflow.empty',
          'No transactions match these filters.',
        )}
      </Text>
    );
  }
  if (currencies.length === 1) return <CashFlowTable {...currencies[0]} />;

  return (
    <Stack gap="lg" mt="md">
      {currencies.map((currency) => (
        <Stack key={currency.currency} gap="xs">
          <Title order={2} size="lg">
            {currency.currency ||
              t('screens.reports.cashflow.noCurrency', 'Without currency')}
          </Title>
          <CashFlowTable {...currency} />
        </Stack>
      ))}
    </Stack>
  );
}

function CashFlowTable({ currency, rows, totals }: Readonly<CashFlowCurrency>) {
  const { t } = useTranslation();
  const theme = useMantineTheme();

  return (
    <Card padding={0} miw={0}>
      <Table.ScrollContainer minWidth={960} type="native">
        <Table
          aria-label={currency}
          highlightOnHover
          className="gu-money"
          fz="sm"
        >
          <CashFlowHeadRow />
          <Table.Tbody>
            {rows.map((row) => (
              <CashFlowRow key={row.categoryId} row={row} />
            ))}
            <Table.Tr
              style={{
                fontWeight: 'bold',
                backgroundColor: theme.colors.gray[5],
                color: 'white',
              }}
            >
              <Table.Td>
                {t('screens.reports.cashflow.total', 'Total')}
              </Table.Td>
              {totals.map((total, month) => (
                <Table.Td key={month} style={{ whiteSpace: 'nowrap' }}>
                  {formatCashFlowAmount(total, currency)}
                </Table.Td>
              ))}
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Card>
  );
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
