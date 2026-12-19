import { Center, Stack, Text } from '@mantine/core';
import { ReactNode } from 'react';

interface WidgetEmptyProps {
  icon: ReactNode;
  message: string;
  height?: number;
}

/** Quiet empty state for a dashboard widget: a greyed icon and one line. */
export function WidgetEmpty({
  icon,
  message,
  height = 160,
}: Readonly<WidgetEmptyProps>) {
  return (
    <Center mih={height}>
      <Stack gap="xs" align="center" c="gray.4">
        {icon}
        <Text size="sm" c="dimmed" ta="center">
          {message}
        </Text>
      </Stack>
    </Center>
  );
}
