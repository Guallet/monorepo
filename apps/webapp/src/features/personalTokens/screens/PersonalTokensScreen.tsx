import { BaseScreen } from '@/components/Screens/BaseScreen';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { PersonalTokenDto } from '@guallet/api-client';
import {
  usePersonalTokens,
  usePersonalTokensMutations,
} from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';
import { Button, Card, Group, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowLeft, IconKey, IconPlus } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PersonalTokenRow } from '../components/PersonalTokenRow';

export function PersonalTokensScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { spacing } = useTheme();
  const {
    personalTokens,
    isLoading,
    isError,
    isFetching,
    refetch,
    dataUpdatedAt,
  } = usePersonalTokens();
  const loadedAt = new Date(dataUpdatedAt);
  const { revokePersonalTokenMutation } = usePersonalTokensMutations();
  const [tokenToRevoke, setTokenToRevoke] = useState<PersonalTokenDto | null>(
    null,
  );

  const openNewTokenForm = () =>
    void navigate({ to: '/settings/api-tokens/new' });

  async function revokeToken(token: PersonalTokenDto) {
    setTokenToRevoke(null);
    try {
      await revokePersonalTokenMutation.mutateAsync({ id: token.id });
      notifications.show({
        message: t(
          'screens.settings.personalTokens.revoke.success',
          'Token revoked.',
        ),
        color: 'success',
      });
    } catch (error) {
      console.error('Failed to revoke personal access token:', error);
      notifications.show({
        title: t('screens.settings.personalTokens.error.title', 'Error'),
        message: t(
          'screens.settings.personalTokens.revoke.error',
          'The token could not be revoked. Please try again.',
        ),
        color: 'error',
      });
    }
  }

  return (
    <>
      <BaseScreen
        isLoading={isLoading || revokePersonalTokenMutation.isPending}
        title={t('screens.settings.personalTokens.title', 'API tokens')}
        description={t(
          'screens.settings.personalTokens.description',
          'Personal access tokens let your own scripts and tools call the Guallet API as you. Each token only reaches the data its scopes allow.',
        )}
        actions={
          <Group gap="xs">
            <Button
              variant="subtle"
              leftSection={<IconArrowLeft size={16} strokeWidth={1.5} />}
              onClick={() => void navigate({ to: '/settings' })}
            >
              {t('screens.settings.title', 'Settings')}
            </Button>
            <Button
              leftSection={<IconPlus size={16} strokeWidth={1.5} />}
              onClick={openNewTokenForm}
            >
              {t('screens.settings.personalTokens.addButton', 'Create token')}
            </Button>
          </Group>
        }
      >
        <Stack gap={spacing.md} pb={spacing.xl}>
          {isError && (
            <LoadErrorAlert
              message={t(
                'screens.settings.personalTokens.loadError',
                'Your API tokens could not be loaded.',
              )}
              isRetrying={isFetching}
              onRetry={() => void refetch()}
            />
          )}
          {!isLoading && !isError && personalTokens.length === 0 && (
            <EmptyState
              illustration={<IconKey size={48} strokeWidth={1.5} />}
              title={t(
                'screens.settings.personalTokens.empty.title',
                'No API tokens',
              )}
              description={t(
                'screens.settings.personalTokens.empty.description',
                'Create a token to use the Guallet API from your own scripts.',
              )}
              primaryAction={{
                label: t(
                  'screens.settings.personalTokens.addButton',
                  'Create token',
                ),
                icon: <IconPlus size={16} strokeWidth={1.5} />,
                onClick: openNewTokenForm,
              }}
            />
          )}
          {personalTokens.length > 0 && (
            <Card p={0}>
              {personalTokens.map((token, index) => (
                <PersonalTokenRow
                  key={token.id}
                  token={token}
                  now={loadedAt}
                  isLast={index === personalTokens.length - 1}
                  onRevoke={() => setTokenToRevoke(token)}
                />
              ))}
            </Card>
          )}
          <Text size="xs" c="dimmed">
            {t(
              'screens.settings.personalTokens.limits',
              'You can have up to 20 tokens. Each token can make up to 120 requests a minute. Expired tokens are removed automatically.',
            )}
          </Text>
        </Stack>
      </BaseScreen>

      <DeleteDialogConfirmation
        isOpen={tokenToRevoke !== null}
        onClose={() => setTokenToRevoke(null)}
        onConfirm={() => {
          if (tokenToRevoke) void revokeToken(tokenToRevoke);
        }}
        title={t(
          'screens.settings.personalTokens.revoke.title',
          'Revoke token',
        )}
        message={t('screens.settings.personalTokens.revoke.message', {
          name: tokenToRevoke?.name ?? '',
          defaultValue:
            'Scripts that use "{{name}}" will stop working straight away.',
        })}
        deleteLabel={t(
          'screens.settings.personalTokens.revoke.confirm',
          'Revoke',
        )}
      />
    </>
  );
}
