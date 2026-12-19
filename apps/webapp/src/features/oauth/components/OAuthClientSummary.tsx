import { Avatar, Group, Stack, Text } from '@mantine/core';
import type { GroupProps } from '@mantine/core';
import { IconPlugConnected } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import type { OAuthPublicClient } from '../hooks/useOAuthClient';

interface OAuthClientSummaryProps extends GroupProps {
  clientId: string;
  client?: OAuthPublicClient | null;
  redirectTarget: string | null;
}

/**
 * Names the application asking for access. Client names can be chosen by
 * anyone who registers a client, so the redirect target is always shown too.
 * The client's `logo_uri` is not loaded: anyone can register a client, and a
 * remote logo would tell its host who opened the page.
 */
export function OAuthClientSummary({
  clientId,
  client,
  redirectTarget,
  ...props
}: Readonly<OAuthClientSummaryProps>) {
  const { t } = useTranslation();
  const name = client?.client_name || hostOf(clientId) || clientId;

  return (
    <Group wrap="nowrap" align="flex-start" {...props}>
      <Avatar radius="md" size="lg">
        <IconPlugConnected />
      </Avatar>
      <Stack gap={2} style={{ minWidth: 0 }}>
        <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
          {name}
        </Text>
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
