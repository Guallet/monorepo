import { Badge, Card, Divider, Group, Stack, Text } from '@mantine/core';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';

export function TransactionsPreview() {
  const { t } = useTranslation();

  const transactions = [
    {
      name: 'Corner Market',
      category: t('landing.preview.groceries', 'Groceries'),
      amount: -59.28,
      isSuggested: true,
    },
    {
      name: t('landing.preview.salary', 'Salary'),
      category: t('landing.preview.income', 'Income'),
      amount: 3150,
      isSuggested: false,
    },
    {
      name: 'Bright Dental',
      category: t('landing.preview.health', 'Health'),
      amount: -58,
      isSuggested: false,
    },
  ];

  return (
    <Card py="sm">
      {transactions.map(({ name, category, amount, isSuggested }, index) => (
        <Fragment key={name}>
          {index > 0 && <Divider />}
          <Group justify="space-between" wrap="nowrap" py="sm">
            <Stack gap={0} miw={0}>
              <Text size="sm" fw={600} truncate>
                {name}
              </Text>
              <Group gap="xs">
                <Text size="sm" c="dimmed">
                  {category}
                </Text>
                {isSuggested && (
                  <Badge variant="light" size="sm" tt="none">
                    {t('landing.preview.suggested', 'Suggested by your rule')}
                  </Badge>
                )}
              </Group>
            </Stack>
            <AmountLabel amount={amount} currencyCode="GBP" colored size="sm" />
          </Group>
        </Fragment>
      ))}
    </Card>
  );
}
