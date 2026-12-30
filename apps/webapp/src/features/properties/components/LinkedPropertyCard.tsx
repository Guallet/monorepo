import { useProperties } from '@guallet/api-react';
import { Card, CardProps, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { PropertyRow } from './PropertyRow';

interface LinkedPropertyCardProps extends CardProps {
  accountId: string;
}

/** The property a mortgage account pays for. Shows nothing without one. */
export function LinkedPropertyCard({
  accountId,
  ...props
}: Readonly<LinkedPropertyCardProps>) {
  const { t } = useTranslation();
  const { properties } = useProperties();
  const property = properties.find(({ mortgageIds }) =>
    mortgageIds.includes(accountId),
  );
  if (!property) return null;

  return (
    <Card p={0} {...props}>
      <Text
        fw={600}
        px={{ base: 'md', sm: 'lg' }}
        pt={{ base: 'md', sm: 'lg' }}
      >
        {t('feature.properties.linkedCard.title', 'Property')}
      </Text>
      <PropertyRow property={property} />
    </Card>
  );
}
