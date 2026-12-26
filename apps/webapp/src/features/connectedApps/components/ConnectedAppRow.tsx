import dayjs from 'dayjs';
import 'dayjs/locale/es';
import relativeTime from 'dayjs/plugin/relativeTime';
import { ConnectedAppDto } from '@guallet/api-client';
import {
  Anchor,
  Badge,
  Button,
  Collapse,
  Group,
  Stack,
  StackProps,
  Text,
} from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OAuthScopeList } from '@/features/oauth/components/OAuthScopeList';
import { useTheme } from '@guallet/ui-react';
import { isHttpsUrl } from '@/utils/httpsUrl';
import { useLocale } from '@/i18n/useLocale';

dayjs.extend(relativeTime);

/** Never in the future, if this device's clock is behind the server's. */
const lastUsed = (value: string) => {
  const now = dayjs();
  const time = dayjs(value);
  return time.isAfter(now) ? now : time;
};

interface ConnectedAppRowProps extends StackProps {
  app: ConnectedAppDto;
  isLast: boolean;
  onRevoke: () => void;
}

export function ConnectedAppRow({
  app,
  isLast,
  onRevoke,
  ...props
}: Readonly<ConnectedAppRowProps>) {
  const { t } = useTranslation();
  const { locale, language } = useLocale();
  const { spacing } = useTheme();
  // Clients that registered themselves can send any address.
  const homepageUrl = isHttpsUrl(app.homepageUrl) ? app.homepageUrl : null;
  const [showAccess, setShowAccess] = useState(false);
  const grantedOn = new Date(app.grantedAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <Stack
      gap="xs"
      px="md"
      py="sm"
      {...props}
      style={{
        borderBottom: isLast ? 'none' : '1px solid var(--mantine-color-gray-2)',
        ...props.style,
      }}
    >
      <Group wrap="nowrap" align="flex-start" gap="md">
        <Stack gap={spacing.xs} style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs">
            <Text size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>
              {homepageUrl ? (
                <Anchor
                  inherit
                  href={homepageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {app.name || app.clientId}
                </Anchor>
              ) : (
                app.name || app.clientId
              )}
            </Text>
            {app.resources.includes('api') && (
              <Badge variant="light">
                {t('screens.settings.connectedApps.row.api', 'API')}
              </Badge>
            )}
            {app.resources.includes('mcp') && (
              <Badge variant="light" color="gray">
                {t('screens.settings.connectedApps.row.mcp', 'AI assistant')}
              </Badge>
            )}
          </Group>
          <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
            {[
              app.createdBy &&
                t('screens.settings.connectedApps.row.createdBy', {
                  name: app.createdBy,
                  defaultValue: 'Created by {{name}}',
                }),
              app.redirectHosts.length > 0 &&
                t('screens.settings.connectedApps.row.returnsTo', {
                  hosts: app.redirectHosts.join(', '),
                  defaultValue: 'Returns to {{hosts}}',
                }),
              t('screens.settings.connectedApps.row.connectedOn', {
                date: grantedOn,
                defaultValue: 'Connected {{date}}',
              }),
              app.lastUsedAt
                ? t('screens.settings.connectedApps.row.lastUsed', {
                    when: lastUsed(app.lastUsedAt).locale(language).fromNow(),
                    defaultValue: 'Last used {{when}}',
                  })
                : t(
                    'screens.settings.connectedApps.row.notUsed',
                    'Not used yet',
                  ),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Stack>
        <Button variant="subtle" color="red" size="xs" onClick={onRevoke}>
          {t('screens.settings.connectedApps.row.disconnect', 'Disconnect')}
        </Button>
      </Group>
      <Button
        variant="subtle"
        size="compact-xs"
        style={{ alignSelf: 'flex-start' }}
        rightSection={
          showAccess ? (
            <IconChevronUp size={14} strokeWidth={1.5} />
          ) : (
            <IconChevronDown size={14} strokeWidth={1.5} />
          )
        }
        aria-expanded={showAccess}
        onClick={() => setShowAccess((value) => !value)}
      >
        {t('screens.settings.connectedApps.row.access', {
          count: app.scopes.length,
          defaultValue_one: '{{count}} permission',
          defaultValue_other: '{{count}} permissions',
        })}
      </Button>
      <Collapse expanded={showAccess}>
        <OAuthScopeList scopes={app.scopes} pb="xs" />
      </Collapse>
    </Stack>
  );
}
