import type { PropertyDto } from '@guallet/api-client';
import { Card, CardProps, SimpleGrid, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { formatDay } from '../models/propertyDays';
import { toMoney } from '../models/propertyMoney';

interface PropertyDetailsProps extends CardProps {
  property: PropertyDto;
}

/** The purchase and the notes of a property. Shows only what is filled in. */
export function PropertyDetails({
  property,
  ...props
}: Readonly<PropertyDetailsProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { purchaseDate, purchasePrice, purchaseCosts, notes } = property;
  const rows = [
    {
      label: t('feature.properties.details.purchaseDate', 'Purchase date'),
      value: purchaseDate && formatDay(purchaseDate, locale),
    },
    {
      label: t('feature.properties.details.purchasePrice', 'Price paid'),
      value: purchasePrice && toMoney(purchasePrice).format(),
    },
    {
      label: t('feature.properties.details.purchaseCosts', 'Purchase costs'),
      value: purchaseCosts && toMoney(purchaseCosts).format(),
    },
  ].filter(({ value }) => value !== null);

  if (rows.length === 0 && !notes) return null;

  return (
    <Card p={{ base: 'md', sm: 'lg' }} {...props}>
      <Text fw={600} mb="md">
        {t('feature.properties.details.title', 'Details')}
      </Text>
      <Stack>
        {rows.length > 0 && (
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            {rows.map(({ label, value }) => (
              <Stack key={label} gap={2}>
                <Text size="xs" c="dimmed">
                  {label}
                </Text>
                <Text fw={500} className="gu-money">
                  {value}
                </Text>
              </Stack>
            ))}
          </SimpleGrid>
        )}
        {notes && (
          <Text
            size="sm"
            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {notes}
          </Text>
        )}
      </Stack>
    </Card>
  );
}
