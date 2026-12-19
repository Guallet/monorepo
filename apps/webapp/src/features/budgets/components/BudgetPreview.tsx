import { FormPreviewCard } from '@/components/Forms/FormPreviewCard';
import { toFiniteAmount } from '@/components/Forms/toFiniteAmount';
import { CategoryIcon } from '@guallet/luna/icons';
import { Money } from '@guallet/money';
import { Box, CardProps, Group, Progress, Stack, Text } from '@mantine/core';
import { IconWallet } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface BudgetPreviewProps extends CardProps {
  name: string;
  /** May be a partial draft such as "-" while the user types. */
  amount: number | string;
  spent: number;
  currency: string;
  colour: string;
  icon: string;
}

/** How the budget being edited will look on the budgets screen. */
export function BudgetPreview({
  name,
  amount: draftAmount,
  spent,
  currency,
  colour,
  icon,
  ...props
}: Readonly<BudgetPreviewProps>) {
  const { t } = useTranslation();
  const amount = toFiniteAmount(draftAmount);
  const tint = colour || 'var(--mantine-color-primary-6)';
  const format = (value: number) =>
    Money.fromCurrencyCode({ amount: value, currencyCode: currency }).format();
  const percent = amount > 0 ? Math.min(100, (spent / amount) * 100) : 0;
  const left = amount - spent;

  return (
    <FormPreviewCard {...props}>
      <Group gap="sm" wrap="nowrap" mb="sm">
        <Box
          w={36}
          h={36}
          bg={tint}
          style={{
            borderRadius: 10,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {icon ? (
            <CategoryIcon name={icon} color="#ffffff" size={18} />
          ) : (
            <IconWallet size={18} color="#ffffff" strokeWidth={1.5} />
          )}
        </Box>
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="sm" fw={600} truncate>
            {name || t('screens.budgets.preview.noName', 'Budget name')}
          </Text>
          <Text size="xs" c="dimmed" className="gu-money" fw={400}>
            {t('screens.budgets.preview.spentOf', {
              defaultValue: '{{spent}} of {{amount}}',
              spent: format(spent),
              amount: format(amount),
            })}
          </Text>
        </Stack>
      </Group>
      <Progress value={percent} color={tint} size="sm" radius="xl" />
      <Text size="xs" c="dimmed" mt="xs">
        {left >= 0
          ? t('screens.budgets.preview.left', {
              defaultValue: '{{amount}} left this month',
              amount: format(left),
            })
          : t('screens.budgets.preview.over', {
              defaultValue: '{{amount}} over this month',
              amount: format(-left),
            })}
      </Text>
    </FormPreviewCard>
  );
}
