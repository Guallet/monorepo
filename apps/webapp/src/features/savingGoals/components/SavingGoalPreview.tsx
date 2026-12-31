import { FormPreviewCard } from '@/components/Forms/FormPreviewCard';
import { Money } from '@guallet/money';
import { CardProps, Group, Progress, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

interface SavingGoalPreviewProps extends CardProps {
  name: string;
  saved: number;
  target: number;
  currency: string;
}

/** How the saving goal being edited will look on the goals screen. */
export function SavingGoalPreview({
  name,
  saved,
  target,
  currency,
  ...props
}: Readonly<SavingGoalPreviewProps>) {
  const { t } = useTranslation();
  const percent = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
  const format = (amount: number) =>
    Money.fromCurrencyCode({ amount, currencyCode: currency }).format();

  return (
    <FormPreviewCard {...props}>
      <Group justify="space-between" wrap="nowrap" mb="xs">
        <Text size="sm" fw={600} truncate>
          {name || t('screens.savingGoals.preview.noName', 'Goal name')}
        </Text>
        <Text size="sm" fw={600} c="primary.6" className="gu-money">
          {Math.round(percent)}%
        </Text>
      </Group>
      <Progress
        aria-label={
          name || t('screens.savingGoals.preview.noName', 'Goal name')
        }
        value={percent}
        size="sm"
        radius="xl"
      />
      <Text size="xs" c="dimmed" mt="xs" className="gu-money" fw={400}>
        {t('screens.savingGoals.preview.savedOf', {
          defaultValue: '{{saved}} of {{target}}',
          saved: format(saved),
          target: format(target),
        })}
      </Text>
    </FormPreviewCard>
  );
}
