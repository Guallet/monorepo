import { AccountDto, MoneyDto } from '@guallet/api-client';
import { Money } from '@guallet/money';
import { useTheme } from '@guallet/ui-react';
import { Card, Divider, Group, Stack, Text } from '@mantine/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SummaryBlock } from './SummaryBlock';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { sumByCurrency } from '@/utils/sumMoney';

function formatMoney(amount: number, currency: string): string {
  return Money.fromCurrencyCode({ amount, currencyCode: currency }).format();
}

interface NetWorthSummaryProps {
  accounts: AccountDto[];
  /** Current values of the properties the user owns. */
  propertyValues: MoneyDto[];
}

export function NetWorthSummary({
  accounts,
  propertyValues,
}: Readonly<NetWorthSummaryProps>) {
  const { spacing } = useTheme();
  const { t } = useTranslation();
  const defaultCurrency = useDefaultCurrency();

  const { totals, assets, liabilities, primary, currencies } = useMemo(() => {
    const balances = [
      ...accounts.map((account) => ({
        currency: account.currency.toUpperCase(),
        amount: Number(account.balance.amount),
      })),
      ...propertyValues,
    ];
    const totals = sumByCurrency(balances);
    const counts: Record<string, number> = {};
    for (const { currency } of balances) {
      counts[currency] = (counts[currency] ?? 0) + 1;
    }

    const primary =
      Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      defaultCurrency;

    return {
      totals,
      assets: sumByCurrency(balances.filter((b) => b.amount > 0)),
      liabilities: sumByCurrency(balances.filter((b) => b.amount < 0)),
      primary,
      currencies: Object.keys(totals),
    };
  }, [accounts, propertyValues, defaultCurrency]);

  const primaryTotal = totals[primary] ?? 0;
  const secondaryCurrencies = currencies.filter((c) => c !== primary);

  return (
    <Card withBorder shadow="sm" radius="lg" p="lg">
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="lg">
        <Stack gap={spacing.xs} miw={240}>
          <Text
            size="xs"
            fw={600}
            tt="uppercase"
            c="dimmed"
            style={{ letterSpacing: '0.06em' }}
          >
            {t('feature.accounts.list.summary.netWorth', 'Net worth')}
          </Text>
          <Group align="baseline" gap="md" wrap="wrap">
            <Text
              fz={36}
              fw={700}
              c={primaryTotal < 0 ? 'red' : undefined}
              style={{
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.02em',
                lineHeight: 1.1,
              }}
            >
              {formatMoney(primaryTotal, primary)}
            </Text>
            {secondaryCurrencies.map((c) => (
              <Text
                key={c}
                fz={16}
                fw={600}
                c="dimmed"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatMoney(totals[c], c)}
              </Text>
            ))}
          </Group>
          {accounts.length > 0 && (
            <Text size="xs" c="dimmed">
              {t('feature.accounts.list.summary.coverage', {
                count: accounts.length,
                accountCount: accounts.length,
                currencyCount: currencies.length,
                defaultValue_one:
                  'Across {{accountCount}} account in {{currencyCount}} currencies',
                defaultValue_other:
                  'Across {{accountCount}} accounts in {{currencyCount}} currencies',
              })}
            </Text>
          )}
          {propertyValues.length > 0 && (
            <Text size="xs" c="dimmed">
              {t('feature.accounts.list.summary.properties', {
                count: propertyValues.length,
                defaultValue_one: 'Includes {{count}} property',
                defaultValue_other: 'Includes {{count}} properties',
              })}
            </Text>
          )}
        </Stack>

        <Group gap="lg" align="flex-start">
          <SummaryBlock
            label={t('feature.accounts.list.summary.assets', 'Assets')}
            totals={assets}
            positive
          />
          <Divider orientation="vertical" />
          <SummaryBlock
            label={t(
              'feature.accounts.list.summary.liabilities',
              'Liabilities',
            )}
            totals={liabilities}
            positive={false}
          />
        </Group>
      </Group>
    </Card>
  );
}
