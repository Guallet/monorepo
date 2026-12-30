import type { PropertyDto } from '@guallet/api-client';
import { Card, CardProps, Divider, Group, Text } from '@mantine/core';
import { Fragment } from 'react';
import { useLocale } from '@/i18n/useLocale';
import { formatTotals, sumByCurrency } from '@/utils/sumMoney';
import { propertyWorth, toMoney } from '../models/propertyMoney';
import { PropertyRow } from './PropertyRow';

interface PropertyListProps extends CardProps {
  title: string;
  properties: PropertyDto[];
}

/** Card with a group of properties and what they are worth together. */
export function PropertyList({
  title,
  properties,
  ...props
}: Readonly<PropertyListProps>) {
  const { locale } = useLocale();
  const totals = Object.entries(
    sumByCurrency(properties.map(propertyWorth)),
  ).map(([currency, amount]) => toMoney({ amount, currency }));

  return (
    <Card p={0} {...props}>
      <Group justify="space-between" px={{ base: 'md', sm: 'lg' }} py="sm">
        <Text className="gu-eyebrow">{title}</Text>
        <Text size="sm" c="dimmed" className="gu-money">
          {formatTotals(totals, locale).join(' · ')}
        </Text>
      </Group>
      {properties.map((property) => (
        <Fragment key={property.id}>
          <Divider />
          <PropertyRow property={property} />
        </Fragment>
      ))}
    </Card>
  );
}
