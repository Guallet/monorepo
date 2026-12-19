import { Avatar, Group, Stack, Text } from '@mantine/core';
import type { GroupProps } from '@mantine/core';
import type { OAuthAppInfoDto } from '@guallet/api-client';
import { IconPlugConnected } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface OAuthClientSummaryProps extends GroupProps {
  clientId: string;
  appInfo?: OAuthAppInfoDto | null;
  redirectTarget: string | null;
}

/**
 * Names the application asking for access. Client names can be chosen by
 * anyone who registers a client, so the redirect target is always shown too,
 * and so is the Guallet user who registered a Developer app.
 * The client's `logo_uri` is not loaded: anyone can register a client, and a
 * remote logo would tell its host who opened the page.
 */
export function OAuthClientSummary({
  clientId,
  appInfo,
  redirectTarget,
  ...props
}: Readonly<OAuthClientSummaryProps>) {
  const { t } = useTranslation();
  const name = appInfo?.name || hostOf(clientId) || clientId;

  return (
    <Group wrap="nowrap" align="flex-start" {...props}>
      <Avatar radius="md" size="lg">
        <IconPlugConnected />
      </Avatar>
      <Stack gap={2} style={{ minWidth: 0 }}>
        <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
          {name}
        </Text>
        {appInfo?.createdBy && (
          <Text size="sm" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
            {t('oauth.client.createdBy', 'Created by {{name}}', {
              name: appInfo.createdBy,
            })}
          </Text>
        )}
        {redirectTarget && (
          <Text size="sm" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
            {t('oauth.client.redirectsTo', 'Returns you to {{host}}', {
              host: redirectTarget,
            })}
          </Text>
        )}
      </Stack>
    </Group>
  );
}

function hostOf(value: string): string | null {
  try {
    return new URL(value).host || null;
  } catch {
    return null;
  }
}
