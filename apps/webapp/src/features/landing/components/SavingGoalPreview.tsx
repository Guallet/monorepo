import { Card, Group, RingProgress, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';

const SAVED = 4140;
const TARGET = 6000;

export function SavingGoalPreview() {
  const { t } = useTranslation();
  const percentage = Math.round((SAVED / TARGET) * 100);

  return (
    <Card>
      <Group wrap="nowrap" gap="md">
        <RingProgress
          size={96}
          thickness={8}
          roundCaps
          sections={[{ value: percentage, color: 'primary' }]}
          label={
            <Text ta="center" className="gu-money">
              {percentage}%
            </Text>
          }
        />
        <Stack gap={0} miw={0}>
          <Text size="sm" fw={600}>
            {t('landing.preview.emergencyFund', 'Emergency fund')}
          </Text>
          <AmountLabel amount={SAVED} currencyCode="GBP" size="xl" />
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {t('landing.preview.target', 'Target')}
            </Text>
            <AmountLabel
              amount={TARGET}
              currencyCode="GBP"
              size="sm"
              fw={400}
              c="dimmed"
            />
          </Group>
        </Stack>
      </Group>
    </Card>
  );
}
