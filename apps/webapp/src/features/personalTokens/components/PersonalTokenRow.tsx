import { PersonalTokenDto } from '@guallet/api-client';
import {
  ActionIcon,
  Badge,
  Group,
  GroupProps,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { useTheme } from '@guallet/ui-react';
import { PersonalTokenAccess } from './PersonalTokenAccess';

interface PersonalTokenRowProps extends GroupProps {
  token: PersonalTokenDto;
  /** The time the list was loaded, to tell which tokens have expired. */
  now: Date;
  isLast: boolean;
  onRevoke: () => void;
}

export function PersonalTokenRow({
  token,
  now,
  isLast,
  onRevoke,
  ...props
}: Readonly<PersonalTokenRowProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { spacing } = useTheme();
  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const isExpired = new Date(token.expiresAt) <= now;

  return (
    <Group
      wrap="nowrap"
      gap="md"
      px="md"
      py="sm"
      {...props}
      style={{
        borderBottom: isLast ? 'none' : '1px solid var(--mantine-color-gray-2)',
        ...props.style,
      }}
    >
      <Stack gap={spacing.xs} style={{ flex: 1, minWidth: 0 }}>
        <Group gap="xs" wrap="nowrap">
          <Text size="sm" fw={600} truncate>
            {token.name}
          </Text>
          {isExpired && (
            <Badge variant="light" color="gray">
              {t('screens.settings.personalTokens.row.expired', 'Expired')}
            </Badge>
          )}
        </Group>
        {token.start && (
          <Text size="xs" c="dimmed" ff="monospace" truncate>
            {`${token.start}…`}
          </Text>
        )}
        <PersonalTokenAccess scopes={token.scopes} />
        <Text size="xs" c="dimmed">
          {isExpired
            ? t('screens.settings.personalTokens.row.expiredOn', {
                date: formatDate(token.expiresAt),
                defaultValue: 'Expired {{date}}',
              })
            : t('screens.settings.personalTokens.row.expiresOn', {
                date: formatDate(token.expiresAt),
                defaultValue: 'Expires {{date}}',
              })}
          {' · '}
          {token.lastUsedAt
            ? t('screens.settings.personalTokens.row.lastUsed', {
                date: formatDate(token.lastUsedAt),
                defaultValue: 'Last used {{date}}',
              })
            : t('screens.settings.personalTokens.row.neverUsed', 'Never used')}
        </Text>
      </Stack>
      <Tooltip
        label={t('screens.settings.personalTokens.row.revoke', 'Revoke token')}
      >
        <ActionIcon
          variant="subtle"
          color="red"
          aria-label={t(
            'screens.settings.personalTokens.row.revoke',
            'Revoke token',
          )}
          onClick={onRevoke}
        >
          <IconTrash size={16} strokeWidth={1.5} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
