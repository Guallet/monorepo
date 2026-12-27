import { BaseScreen } from '@/components/Screens/BaseScreen';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { useDeveloperApps, useDeveloperAppsSettings } from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';
import { Button, Card, Group, Stack, Text } from '@mantine/core';
import { IconApps, IconArrowLeft, IconPlus } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { DeveloperAppRow } from '../components/DeveloperAppRow';
import { MAX_DEVELOPER_APPS } from '../models/developerAppForm';

export function DeveloperAppsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { spacing } = useTheme();
  const { developerApps, ...apps } = useDeveloperApps();
  const { settings, ...appSettings } = useDeveloperAppsSettings();
  const isLoading = apps.isLoading || appSettings.isLoading;
  const isError = apps.isError || appSettings.isError;
  const isEnabled = settings?.enabled === true;
  const reload = () => {
    void apps.refetch();
    void appSettings.refetch();
  };

  const openNewAppForm = () =>
    void navigate({ to: '/settings/developer-apps/new' });

  return (
    <BaseScreen
      isLoading={isLoading}
      title={t('screens.settings.developerApps.title', 'Developer apps')}
      description={t(
        'screens.settings.developerApps.description',
        'Register OAuth apps that call the Guallet API on behalf of other Guallet users, with their consent.',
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
            onClick={openNewAppForm}
            disabled={!isEnabled || developerApps.length >= MAX_DEVELOPER_APPS}
          >
            {t('screens.settings.developerApps.addButton', 'Register app')}
          </Button>
        </Group>
      }
    >
      <Stack gap={spacing.md} pb={spacing.xl}>
        {isError && (
          <LoadErrorAlert
            message={t(
              'screens.settings.developerApps.loadError',
              'Your apps could not be loaded.',
            )}
            isRetrying={apps.isFetching || appSettings.isFetching}
            onRetry={reload}
          />
        )}
        {!isLoading && !isError && !isEnabled && (
          <EmptyState
            illustration={<IconApps size={48} strokeWidth={1.5} />}
            title={t(
              'screens.settings.developerApps.disabled.title',
              'External apps are not enabled',
            )}
            description={t(
              'screens.settings.developerApps.disabled.description',
              'This server does not let users register apps. Its operator can enable them.',
            )}
          />
        )}
        {!isLoading && !isError && isEnabled && developerApps.length === 0 && (
          <EmptyState
            illustration={<IconApps size={48} strokeWidth={1.5} />}
            title={t(
              'screens.settings.developerApps.empty.title',
              'No developer apps',
            )}
            description={t(
              'screens.settings.developerApps.empty.description',
              'Register an app to let other people connect it to their Guallet data. For your own scripts, an API token is simpler.',
            )}
            primaryAction={{
              label: t(
                'screens.settings.developerApps.addButton',
                'Register app',
              ),
              icon: <IconPlus size={16} strokeWidth={1.5} />,
              onClick: openNewAppForm,
            }}
          />
        )}
        {developerApps.length > 0 && (
          <Card p={0}>
            {developerApps.map((app, index) => (
              <DeveloperAppRow
                key={app.clientId}
                app={app}
                isLast={index === developerApps.length - 1}
                onOpen={() =>
                  void navigate({
                    to: '/settings/developer-apps/$clientId',
                    params: { clientId: app.clientId },
                  })
                }
              />
            ))}
          </Card>
        )}
        <Text size="xs" c="dimmed">
          {t('screens.settings.developerApps.limits', {
            max: MAX_DEVELOPER_APPS,
            defaultValue:
              'You can register up to {{max}} apps. Apps you register are not reviewed by Guallet: users see that, and your name, when they connect them.',
          })}
        </Text>
      </Stack>
    </BaseScreen>
  );
}
