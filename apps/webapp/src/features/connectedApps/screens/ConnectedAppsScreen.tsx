import { BaseScreen } from '@/components/Screens/BaseScreen';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { ConnectedAppDto } from '@guallet/api-client';
import {
  useConnectedApps,
  useConnectedAppsMutations,
} from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';
import { Button, Card, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowLeft, IconPlugConnected } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConnectedAppRow } from '../components/ConnectedAppRow';

export function ConnectedAppsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { spacing } = useTheme();
  const { connectedApps, isLoading, isError, isFetching, refetch } =
    useConnectedApps();
  const { revokeConnectedAppMutation } = useConnectedAppsMutations();
  const [appToRevoke, setAppToRevoke] = useState<ConnectedAppDto | null>(null);

  async function revokeApp(app: ConnectedAppDto) {
    setAppToRevoke(null);
    try {
      await revokeConnectedAppMutation.mutateAsync({ clientId: app.clientId });
      notifications.show({
        message: t(
          'screens.settings.connectedApps.revoke.success',
          'App disconnected.',
        ),
        color: 'success',
      });
    } catch (error) {
      console.error('Failed to disconnect app:', error);
      notifications.show({
        title: t('screens.settings.connectedApps.error.title', 'Error'),
        message: t(
          'screens.settings.connectedApps.revoke.error',
          'The app could not be disconnected. Please try again.',
        ),
        color: 'error',
      });
    }
  }

  return (
    <>
      <BaseScreen
        isLoading={isLoading || revokeConnectedAppMutation.isPending}
        title={t('screens.settings.connectedApps.title', 'Connected apps')}
        description={t(
          'screens.settings.connectedApps.description',
          'Apps and AI assistants you allowed to use your Guallet data. Disconnect one to stop its access straight away.',
        )}
        actions={
          <Button
            variant="subtle"
            leftSection={<IconArrowLeft size={16} strokeWidth={1.5} />}
            onClick={() => void navigate({ to: '/settings' })}
          >
            {t('screens.settings.title', 'Settings')}
          </Button>
        }
      >
        <Stack gap={spacing.md} pb={spacing.xl}>
          {isError && (
            <LoadErrorAlert
              message={t(
                'screens.settings.connectedApps.loadError',
                'Your connected apps could not be loaded.',
              )}
              isRetrying={isFetching}
              onRetry={() => void refetch()}
            />
          )}
          {!isLoading && !isError && connectedApps.length === 0 && (
            <EmptyState
              illustration={<IconPlugConnected size={48} strokeWidth={1.5} />}
              title={t(
                'screens.settings.connectedApps.empty.title',
                'No connected apps',
              )}
              description={t(
                'screens.settings.connectedApps.empty.description',
                'Apps you allow to access your data appear here.',
              )}
            />
          )}
          {connectedApps.length > 0 && (
            <Card p={0}>
              {connectedApps.map((app, index) => (
                <ConnectedAppRow
                  key={app.clientId}
                  app={app}
                  isLast={index === connectedApps.length - 1}
                  onRevoke={() => setAppToRevoke(app)}
                />
              ))}
            </Card>
          )}
        </Stack>
      </BaseScreen>

      <DeleteDialogConfirmation
        isOpen={appToRevoke !== null}
        onClose={() => setAppToRevoke(null)}
        onConfirm={() => {
          if (appToRevoke) void revokeApp(appToRevoke);
        }}
        title={t(
          'screens.settings.connectedApps.revoke.title',
          'Disconnect app',
        )}
        message={t('screens.settings.connectedApps.revoke.message', {
          name: appToRevoke?.name || appToRevoke?.clientId,
          defaultValue:
            '"{{name}}" will lose access to your data straight away. You can connect it again later from the app.',
        })}
        isIrreversible={false}
        deleteLabel={t(
          'screens.settings.connectedApps.revoke.confirm',
          'Disconnect',
        )}
      />
    </>
  );
}
