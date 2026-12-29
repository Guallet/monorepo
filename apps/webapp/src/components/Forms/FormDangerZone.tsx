import { Button, Card, CardProps, Group, Stack, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';

interface FormDangerZoneProps extends CardProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  loading?: boolean;
}

/** Card for an irreversible action, placed under an edit form. */
export function FormDangerZone({
  title,
  description,
  actionLabel,
  onAction,
  loading = false,
  ...props
}: Readonly<FormDangerZoneProps>) {
  return (
    <Card p={{ base: 'md', sm: 'lg' }} {...props}>
      <Group justify="space-between" gap="md">
        <Stack gap={2} style={{ flex: '1 1 240px' }}>
          <Text fw={600} size="sm">
            {title}
          </Text>
          <Text size="xs" c="dimmed">
            {description}
          </Text>
        </Stack>
        <Button
          variant="outline"
          color="error"
          leftSection={<IconTrash size={16} />}
          onClick={onAction}
          loading={loading}
        >
          {actionLabel}
        </Button>
      </Group>
    </Card>
  );
}
