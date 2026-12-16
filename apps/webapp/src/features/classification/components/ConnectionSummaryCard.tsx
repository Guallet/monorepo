import { DecisionConnectionDto } from '@guallet/api-client';
import { useTheme } from '@guallet/ui-react';
import {
  ActionIcon,
  Alert,
  Button,
  Card,
  CardProps,
  Divider,
  Group,
  Menu,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  ThemeIcon,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconDots,
  IconEdit,
  IconPlugConnected,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useTranslation } from 'react-i18next';
import {
  connectionHealth,
  hasFailedTest,
  useConnectionStatusText,
} from '../hooks/useConnectionStatusText';
import { ConnectionStatusBadge } from './ConnectionStatusBadge';

dayjs.extend(relativeTime);

interface ConnectionSummaryCardProps extends Omit<CardProps, 'children'> {
  connection: DecisionConnectionDto;
  isTesting: boolean;
  isToggling: boolean;
  onTest: () => void;
  onEdit: () => void;
  onToggleActive: (isActive: boolean) => void;
  onDelete: () => void;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function ConnectionSummaryCard({
  connection,
  isTesting,
  isToggling,
  onTest,
  onEdit,
  onToggleActive,
  onDelete,
  ...props
}: Readonly<ConnectionSummaryCardProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { describeStatus } = useConnectionStatusText();
  const health = connectionHealth(connection);

  const authLabels: Record<DecisionConnectionDto['authType'], string> = {
    none: t('classification.auth.none', 'None'),
    bearer: t('classification.auth.bearer', 'Bearer token'),
    header: t('classification.auth.header', 'API key header'),
    basic: t('classification.auth.basic', 'Username and password'),
  };

  const details = [
    {
      label: t('classification.summary.address', 'Address'),
      value: connection.baseUrl,
    },
    {
      label: t('classification.summary.model', 'Model'),
      value: connection.model,
    },
    {
      label: t('classification.summary.authentication', 'Authentication'),
      value: connection.credentialHint
        ? t('classification.summary.authWithHint', '{{type}} ending {{hint}}', {
            type: authLabels[connection.authType],
            hint: connection.credentialHint,
          })
        : authLabels[connection.authType],
    },
    {
      label: t('classification.summary.notes', 'Transaction notes'),
      value: connection.sendNotes
        ? t('classification.summary.notesShared', 'Shared')
        : t('classification.summary.notesNotShared', 'Not shared'),
    },
  ];

  return (
    <Card withBorder shadow="sm" radius="lg" padding="lg" {...props}>
      <Stack gap={spacing.md}>
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Group gap={spacing.md} wrap="nowrap" style={{ minWidth: 0 }}>
            <ThemeIcon size={40} radius="md" variant="light" color="primary">
              <IconPlugConnected size={24} strokeWidth={1.5} />
            </ThemeIcon>
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Group gap={spacing.sm} wrap="nowrap">
                <Text fw={600} truncate>
                  {connection.displayName}
                </Text>
                <ConnectionStatusBadge
                  health={health}
                  style={{ flexShrink: 0 }}
                />
              </Group>
              <Text size="sm" c="dimmed" truncate>
                {hostOf(connection.baseUrl)}
                {connection.lastTestAt
                  ? ` · ${t(
                      'classification.summary.lastTested',
                      'Tested {{when}}',
                      { when: dayjs(connection.lastTestAt).fromNow() },
                    )}`
                  : ''}
              </Text>
            </Stack>
          </Group>

          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="lg"
                aria-label={t(
                  'classification.summary.moreActions',
                  'More actions',
                )}
              >
                <IconDots size={20} strokeWidth={1.5} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconEdit size={16} strokeWidth={1.5} />}
                onClick={onEdit}
              >
                {t('classification.summary.edit', 'Edit connection')}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                color="error"
                leftSection={<IconTrash size={16} strokeWidth={1.5} />}
                onClick={onDelete}
              >
                {t('classification.delete', 'Delete connection')}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>

        {health === 'attention' && (
          <Alert
            color="error"
            variant="light"
            radius="md"
            icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
            title={t(
              'classification.summary.attentionTitle',
              'Suggestions are paused',
            )}
          >
            {describeStatus(connection.lastTestStatus)}
          </Alert>
        )}
        {health === 'active' && hasFailedTest(connection) && (
          <Alert
            color="warning"
            variant="light"
            radius="md"
            icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
            title={t(
              'classification.summary.warningTitle',
              'The last test did not pass',
            )}
          >
            {describeStatus(connection.lastTestStatus)}
          </Alert>
        )}

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={spacing.md}>
          {details.map((detail) => (
            <Stack key={detail.label} gap={2} style={{ minWidth: 0 }}>
              <Text size="xs" c="dimmed">
                {detail.label}
              </Text>
              <Text size="sm" truncate>
                {detail.value}
              </Text>
            </Stack>
          ))}
        </SimpleGrid>

        <Divider />

        <Group justify="space-between" wrap="wrap" gap={spacing.sm}>
          <Switch
            checked={connection.isActive}
            disabled={isToggling}
            onChange={(event) => onToggleActive(event.currentTarget.checked)}
            label={t(
              'classification.active',
              'Suggest categories for new transactions',
            )}
          />
          <Group gap={spacing.sm}>
            <Button
              variant="default"
              leftSection={<IconRefresh size={16} strokeWidth={1.5} />}
              loading={isTesting}
              onClick={onTest}
            >
              {t('classification.testSaved', 'Test connection')}
            </Button>
            <Button
              variant="light"
              leftSection={<IconEdit size={16} strokeWidth={1.5} />}
              onClick={onEdit}
            >
              {t('classification.summary.edit', 'Edit connection')}
            </Button>
          </Group>
        </Group>
      </Stack>
    </Card>
  );
}
