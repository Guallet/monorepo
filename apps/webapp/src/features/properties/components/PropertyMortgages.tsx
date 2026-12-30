import type { PropertyDto } from '@guallet/api-client';
import { useAccounts } from '@guallet/api-react';
import { Anchor, Card, CardProps, Group, Stack, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { AccountAvatar } from '@/features/accounts/components/AccountAvatar';
import { isUnavailable } from '@/utils/isUnavailable';

interface PropertyMortgagesProps extends CardProps {
  property: PropertyDto;
}

/** The mortgage accounts linked to a property, with their balances. */
export function PropertyMortgages({
  property,
  ...props
}: Readonly<PropertyMortgagesProps>) {
  const { t } = useTranslation();
  const accountsQuery = useAccounts();
  const { accounts } = accountsQuery;
  const mortgages = accounts.filter(({ id }) =>
    property.mortgageIds.includes(id),
  );

  return (
    <Card p={{ base: 'md', sm: 'lg' }} {...props}>
      <Text fw={600} mb="md">
        {t('feature.properties.mortgages.title', 'Mortgages')}
      </Text>
      {property.mortgageIds.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t(
            'feature.properties.mortgages.empty',
            'No mortgage linked. Edit the property to link one and see your equity.',
          )}
        </Text>
      ) : mortgages.length === 0 && isUnavailable(accountsQuery) ? (
        <LoadErrorAlert
          message={t(
            'feature.accounts.list.accountsError',
            "Couldn't load your accounts.",
          )}
          isRetrying={accountsQuery.isRefetching}
          onRetry={() => void accountsQuery.refetch()}
        />
      ) : (
        <Stack gap="sm">
          {mortgages.map((mortgage) => (
            <Group key={mortgage.id} wrap="nowrap" gap="sm">
              <AccountAvatar accountId={mortgage.id} size={32} radius="xl" />
              <Anchor
                size="sm"
                truncate
                style={{ flex: 1 }}
                renderRoot={(rootProps) => (
                  <Link
                    to="/accounts/$id"
                    params={{ id: mortgage.id }}
                    {...rootProps}
                  />
                )}
              >
                {mortgage.name}
              </Anchor>
              <AmountLabel
                amount={mortgage.balance.amount}
                currencyCode={mortgage.balance.currency}
                size="sm"
              />
            </Group>
          ))}
        </Stack>
      )}
    </Card>
  );
}
