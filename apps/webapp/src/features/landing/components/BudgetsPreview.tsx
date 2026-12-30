import { Box, Card, Group, Progress, Stack, Text } from '@mantine/core';
import { Money } from '@guallet/money';
import { useTranslation } from 'react-i18next';

function formatPounds(amount: number) {
  return Money.fromCurrencyCode({ amount, currencyCode: 'GBP' }).format();
}

export function BudgetsPreview() {
  const { t } = useTranslation();

  const budgets = [
    {
      name: t('landing.preview.groceries', 'Groceries'),
      spent: 287.75,
      limit: 350,
    },
    {
      name: t('landing.preview.transport', 'Getting around'),
      spent: 62.54,
      limit: 80,
    },
    { name: t('landing.preview.fun', 'Fun'), spent: 36.7, limit: 60 },
  ];

  return (
    <Card>
      <Stack gap="lg">
        {budgets.map(({ name, spent, limit }) => (
          <Box key={name}>
            <Group justify="space-between" gap="xs" mb="xs">
              <Text size="sm">{name}</Text>
              <Text size="sm" c="dimmed" className="gu-money" fw={400}>
                <Text span inherit fw={700} c="var(--gu-black)">
                  {formatPounds(spent)}
                </Text>
                {` / ${formatPounds(limit)}`}
              </Text>
            </Group>
            <Progress value={(spent / limit) * 100} aria-label={name} />
          </Box>
        ))}
      </Stack>
    </Card>
  );
}
