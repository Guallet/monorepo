import type { PropertyDto } from '@guallet/api-client';
import { Group, Stack, Text, ThemeIcon, UnstyledButton } from '@mantine/core';
import { IconHome } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { useLocale } from '@/i18n/useLocale';
import { formatDay } from '../models/propertyDays';
import { propertyWorth, toMoney } from '../models/propertyMoney';

interface PropertyRowProps {
  property: PropertyDto;
}

/** A property in a list: its value and equity, or its price once sold. */
export function PropertyRow({ property }: Readonly<PropertyRowProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const worth = propertyWorth(property);
  const detail = property.saleDate
    ? t('feature.properties.row.sold', 'Sold {{date}}', {
        date: formatDay(property.saleDate, locale),
      })
    : property.mortgageIds.length > 0 && property.equity
      ? t('feature.properties.row.equity', 'Equity {{amount}}', {
          amount: toMoney(property.equity).format(),
        })
      : null;

  return (
    <UnstyledButton
      display="block"
      p={{ base: 'md', sm: 'lg' }}
      renderRoot={(props) => (
        <Link to="/properties/$id" params={{ id: property.id }} {...props} />
      )}
    >
      <Group wrap="nowrap" gap="md">
        <ThemeIcon variant="light" size="lg" radius="xl">
          <IconHome size={20} strokeWidth={1.5} />
        </ThemeIcon>
        <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600} truncate>
            {property.name}
          </Text>
          {property.address && (
            <Text size="xs" c="dimmed" truncate>
              {property.address}
            </Text>
          )}
        </Stack>
        <Stack gap={0} align="flex-end">
          <AmountLabel
            amount={worth.amount}
            currencyCode={worth.currency}
            size="md"
          />
          {detail && (
            <Text size="xs" c="dimmed" className="gu-money" fw={400}>
              {detail}
            </Text>
          )}
        </Stack>
      </Group>
    </UnstyledButton>
  );
}
