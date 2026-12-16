import { ClassificationStatsDto } from '@guallet/api-client';
import { useTheme } from '@guallet/ui-react';
import {
  Card,
  CardProps,
  Group,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';

interface ReviewStatsCardProps extends Omit<CardProps, 'children'> {
  stats: ClassificationStatsDto;
}

export function ReviewStatsCard({
  stats,
  ...props
}: Readonly<ReviewStatsCardProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const reviewed = stats.accepted + stats.rejected + stats.dismissed;

  const tiles = [
    {
      label: t('classification.stats.accepted', 'Accepted'),
      value: stats.accepted,
    },
    {
      label: t('classification.stats.corrected', 'Corrected'),
      value: stats.rejected,
    },
    {
      label: t('classification.stats.dismissed', 'Dismissed'),
      value: stats.dismissed,
    },
  ];

  return (
    <Card withBorder shadow="sm" radius="lg" padding="lg" {...props}>
      <Stack gap={spacing.md}>
        <Stack gap={spacing.xs}>
          <Text
            size="xs"
            fw={600}
            c="dimmed"
            tt="uppercase"
            style={{ letterSpacing: '0.04em' }}
          >
            {t('classification.stats.eyebrow', 'Your reviews, last 30 days')}
          </Text>
          {reviewed === 0 ? (
            <Text size="sm" c="dimmed">
              {t(
                'classification.stats.empty',
                'Accept, correct or dismiss suggestions in the inbox to see how often the service gets it right.',
              )}
            </Text>
          ) : (
            <Group align="baseline" gap={spacing.sm}>
              <Title order={2} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {stats.acceptanceRate === null
                  ? '—'
                  : `${Math.round(stats.acceptanceRate * 100)}%`}
              </Title>
              <Text size="sm" c="dimmed">
                {t(
                  'classification.stats.acceptanceRate',
                  'of reviewed suggestions accepted',
                )}
              </Text>
            </Group>
          )}
        </Stack>

        {reviewed > 0 && (
          <>
            <Progress.Root size="sm" radius="xl">
              <Progress.Section
                value={(stats.accepted / reviewed) * 100}
                color="success"
              />
              <Progress.Section
                value={(stats.rejected / reviewed) * 100}
                color="warning"
              />
              <Progress.Section
                value={(stats.dismissed / reviewed) * 100}
                color="gray"
              />
            </Progress.Root>
            <SimpleGrid cols={3} spacing={spacing.md}>
              {tiles.map((tile) => (
                <Stack key={tile.label} gap={2}>
                  <Text size="xs" c="dimmed">
                    {tile.label}
                  </Text>
                  <Text fw={600} style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tile.value}
                  </Text>
                </Stack>
              ))}
            </SimpleGrid>
          </>
        )}

        <Text size="xs" c="dimmed">
          {t(
            'classification.stats.disclaimer',
            'Review counts show how you responded, not measured accuracy.',
          )}
        </Text>
      </Stack>
    </Card>
  );
}
