import { DeveloperAppDto } from '@guallet/api-client';
import {
  Badge,
  Group,
  GroupProps,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useTheme } from '@guallet/ui-react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';

interface DeveloperAppRowProps extends GroupProps {
  app: DeveloperAppDto;
  isLast: boolean;
  onOpen: () => void;
}

export function DeveloperAppRow({
  app,
  isLast,
  onOpen,
  ...props
}: Readonly<DeveloperAppRowProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { locale } = useLocale();
  const createdOn = new Date(app.createdAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <UnstyledButton
      onClick={onOpen}
      w="100%"
      style={{
        borderBottom: isLast ? 'none' : '1px solid var(--mantine-color-gray-2)',
      }}
    >
      <Group wrap="nowrap" gap="md" px="md" py="sm" {...props}>
        <Stack gap={spacing.xs} style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs" wrap="nowrap">
            <Text size="sm" fw={600} truncate>
              {app.name}
            </Text>
            <Badge
              variant="light"
              color={app.type === 'public' ? 'gray' : 'blue'}
            >
              {app.type === 'public'
                ? t('screens.settings.developerApps.row.public', 'Public')
                : t(
                    'screens.settings.developerApps.row.confidential',
                    'Server',
                  )}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed" ff="monospace" truncate>
            {app.clientId}
          </Text>
          <Text size="xs" c="dimmed">
            {t('screens.settings.developerApps.row.createdOn', {
              date: createdOn,
              defaultValue: 'Created {{date}}',
            })}
          </Text>
        </Stack>
        <IconChevronRight size={16} strokeWidth={1.5} />
      </Group>
    </UnstyledButton>
  );
}
