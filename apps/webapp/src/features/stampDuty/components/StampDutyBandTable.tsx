import type { MoneyFormatOptions } from '@guallet/money';
import { Money } from '@guallet/money';
import { Card, ScrollArea, Stack, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { formatPercentage } from '@/utils/formatPercentage';
import type { StampDutyBandResult, StampDutyResult } from '../models/stampDuty';

interface StampDutyBandTableProps {
  result: StampDutyResult;
  currency: string;
}

function formatCurrency(
  amount: number,
  currency: string,
  options?: MoneyFormatOptions,
): string {
  return Money.fromCurrencyCode({ amount, currencyCode: currency }).format(
    options,
  );
}

export function StampDutyBandTable({
  result,
  currency,
}: Readonly<StampDutyBandTableProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const formatRate = (rate: number) =>
    formatPercentage(rate, locale, { min: 0, max: 2 });
  const getBandLabel = ({ min, max }: StampDutyBandResult) =>
    max === null
      ? t('screens.tools.stampDuty.bandTable.topBand', 'Over {{amount}}', {
          amount: formatCurrency(min, currency),
        })
      : `${formatCurrency(min, currency)} – ${formatCurrency(max, currency)}`;

  return (
    <Card withBorder shadow="sm" radius="lg" p="lg">
      <Stack gap="md">
        <Text fw={600}>
          {t('screens.tools.stampDuty.bandTable.title', 'Tax band breakdown')}
        </Text>

        <ScrollArea>
          <Table striped highlightOnHover withTableBorder withColumnBorders>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>
                  {t('screens.tools.stampDuty.bandTable.band', 'Band')}
                </Table.Th>
                <Table.Th>
                  {t('screens.tools.stampDuty.bandTable.rate', 'Rate')}
                </Table.Th>
                <Table.Th>
                  {t(
                    'screens.tools.stampDuty.bandTable.taxableAmount',
                    'Taxable amount',
                  )}
                </Table.Th>
                <Table.Th>
                  {t('screens.tools.stampDuty.bandTable.taxDue', 'Tax due')}
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {result.bands.map((band) => (
                <Table.Tr
                  key={band.min}
                  style={{ opacity: band.taxableAmount === 0 ? 0.45 : 1 }}
                >
                  <Table.Td>{getBandLabel(band)}</Table.Td>
                  <Table.Td>{formatRate(band.rate)}</Table.Td>
                  <Table.Td>
                    {formatCurrency(band.taxableAmount, currency)}
                  </Table.Td>
                  <Table.Td>{formatCurrency(band.taxDue, currency)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
            <Table.Tfoot>
              <Table.Tr>
                <Table.Th>
                  {t('screens.tools.stampDuty.bandTable.total', 'Total')}
                </Table.Th>
                <Table.Th>{formatRate(result.effectiveRate)}</Table.Th>
                <Table.Th>—</Table.Th>
                <Table.Th>{formatCurrency(result.totalDue, currency)}</Table.Th>
              </Table.Tr>
            </Table.Tfoot>
          </Table>
        </ScrollArea>
      </Stack>
    </Card>
  );
}
