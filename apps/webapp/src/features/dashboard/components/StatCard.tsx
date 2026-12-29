import { Badge, Card, CardProps, Group, Skeleton, Text } from '@mantine/core';
import { ReactNode } from 'react';

export type StatTrend = 'positive' | 'negative' | 'neutral';

interface StatCardProps extends CardProps {
  label: string;
  value: ReactNode;
  /** Short change figure, such as "+2.4%". */
  delta?: string;
  /** Whether the change is good, bad or neither for the user. */
  trend?: StatTrend;
  note?: ReactNode;
  isLoading?: boolean;
}

const trendColor: Record<StatTrend, string> = {
  positive: 'green',
  negative: 'red',
  neutral: 'gray',
};

/** A headline figure for the dashboard's top row. */
export function StatCard({
  label,
  value,
  delta,
  trend = 'neutral',
  note,
  isLoading = false,
  ...props
}: Readonly<StatCardProps>) {
  return (
    <Card {...props}>
      <Text className="gu-eyebrow">{label}</Text>
      {isLoading ? (
        <Skeleton h={34} mt="xs" w="70%" />
      ) : (
        <Text
          mt={6}
          fz={{ base: 24, sm: 28 }}
          fw={700}
          lh={1.2}
          style={{
            letterSpacing: '-0.02em',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {value}
        </Text>
      )}
      {(delta || note) && (
        <Group gap={6} mt="xs" wrap="nowrap">
          {delta && (
            <Badge
              variant="light"
              color={trendColor[trend]}
              style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}
            >
              {delta}
            </Badge>
          )}
          {note && (
            <Text size="xs" c="dimmed" truncate>
              {note}
            </Text>
          )}
        </Group>
      )}
    </Card>
  );
}
