import { useState } from 'react';
import { Alert, Button, Card, Grid, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@guallet/ui-react';
import {
  useClassificationMutations,
  useClassificationStats,
  useDecisionConnection,
} from '@guallet/api-react';
import {
  CreateDecisionConnectionRequest,
  DecisionConnectionDto,
} from '@guallet/api-client';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconPlugConnected,
  IconPlus,
} from '@tabler/icons-react';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { DecisionConnectionForm } from '../components/DecisionConnectionForm';
import { ConnectionSummaryCard } from '../components/ConnectionSummaryCard';
import { ReviewStatsCard } from '../components/ReviewStatsCard';
import { useConnectionStatusText } from '../hooks/useConnectionStatusText';

export function ClassificationSettingsScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const navigate = useNavigate();
  const { describeStatus } = useConnectionStatusText();
  const { connection, isLoading, isError } = useDecisionConnection();
  const stats = useClassificationStats();
  const actions = useClassificationMutations();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  function notifyTest(ok: boolean, status: string) {
    notifications.show({
      color: ok ? 'success' : 'error',
      title: ok
        ? t('classification.testOk', 'Connection test passed')
        : t('classification.testFailed', 'Connection test failed'),
      message: describeStatus(status),
    });
  }

  /** A paused connection is saved without contacting the service. */
  function notifySavedUntested() {
    notifications.show({
      color: 'success',
      message: t('classification.savedPaused', 'Connection saved.'),
    });
  }

  /** Reports the test the API ran while saving an active connection. */
  function notifySavedTested(result: DecisionConnectionDto) {
    if (result.lastTestStatus === 'ok') {
      notifications.show({
        color: 'success',
        message: t('classification.saved', 'Connection saved and tested.'),
      });
      return;
    }
    notifications.show({
      color: 'warning',
      title: result.isActive
        ? t(
            'classification.testWarningTitle',
            'Saved, but the test did not pass',
          )
        : t(
            'classification.inactiveTitle',
            'Saved, but suggestions are paused',
          ),
      message: describeStatus(result.lastTestStatus),
    });
  }

  async function save(request: CreateDecisionConnectionRequest) {
    try {
      const result = await (connection
        ? actions.update.mutateAsync(request)
        : actions.create.mutateAsync(request));
      setIsEditing(false);
      if (request.isActive === false) notifySavedUntested();
      else notifySavedTested(result);
    } catch {
      notifications.show({
        color: 'error',
        title: t('classification.saveErrorTitle', 'Connection not saved'),
        message: t(
          'classification.saveError',
          'Check the address and credentials, then try again.',
        ),
      });
    }
  }

  async function testSaved() {
    try {
      const result = await actions.test.mutateAsync(undefined);
      notifyTest(result.ok, result.status);
    } catch {
      notifyTest(false, 'unavailable');
    }
  }

  async function toggleActive(isActive: boolean) {
    try {
      const result = await actions.update.mutateAsync({ isActive });
      if (isActive && !result.isActive) {
        notifyTest(false, result.lastTestStatus ?? 'unavailable');
      }
    } catch {
      notifications.show({
        color: 'error',
        message: t(
          'classification.toggleError',
          'Could not update the connection. Try again.',
        ),
      });
    }
  }

  async function remove() {
    try {
      await actions.remove.mutateAsync(undefined);
      setIsDeleting(false);
      notifications.show({
        color: 'success',
        message: t('classification.deleted', 'Connection deleted.'),
      });
    } catch {
      notifications.show({
        color: 'error',
        message: t(
          'classification.deleteError',
          'Could not delete the connection.',
        ),
      });
    }
  }

  const howItWorks = [
    {
      title: t('classification.how.rulesTitle', '1. Your rules come first'),
      body: t(
        'classification.how.rulesBody',
        'Transactions that match one of your rules get that category without contacting any service.',
      ),
    },
    {
      title: t('classification.how.serviceTitle', '2. The service suggests'),
      body: t(
        'classification.how.serviceBody',
        'For the rest, your service scores each of your categories and Guallet keeps only clear winners.',
      ),
    },
    {
      title: t('classification.how.reviewTitle', '3. You decide'),
      body: t(
        'classification.how.reviewBody',
        'Suggestions wait in the inbox until you accept, change or dismiss them.',
      ),
    },
  ];

  function renderContent() {
    if (isError) {
      return (
        <Alert
          color="error"
          variant="light"
          radius="md"
          icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
        >
          {t(
            'classification.loadError',
            'Could not load classification settings.',
          )}
        </Alert>
      );
    }

    if (isEditing) {
      return (
        <Card withBorder shadow="sm" radius="lg" padding="lg">
          <DecisionConnectionForm
            connection={connection}
            isSaving={actions.create.isPending || actions.update.isPending}
            isTesting={actions.test.isPending}
            onSave={(request) => void save(request)}
            onTestDraft={(request) => actions.test.mutateAsync(request)}
            onCancel={() => setIsEditing(false)}
          />
        </Card>
      );
    }

    if (!connection) {
      return (
        <EmptyState
          illustration={<IconPlugConnected size={48} strokeWidth={1.5} />}
          title={t(
            'classification.empty.title',
            'Get category suggestions for your inbox',
          )}
          description={t(
            'classification.empty.description',
            'Connect your own Jev-compatible decision service to suggest categories when none of your rules match. It is optional, and nothing changes until you review it.',
          )}
          primaryAction={{
            label: t('classification.empty.connect', 'Connect a service'),
            icon: <IconPlus size={16} strokeWidth={1.5} />,
            onClick: () => setIsEditing(true),
          }}
          secondaryAction={{
            label: t('classification.empty.rules', 'Manage rules'),
            onClick: () => void navigate({ to: '/categories/rules' }),
          }}
          traits={howItWorks}
        />
      );
    }

    return (
      <Grid gap={spacing.md}>
        <Grid.Col span={{ base: 12, md: 7 }}>
          <ConnectionSummaryCard
            connection={connection}
            isTesting={actions.test.isPending}
            isToggling={actions.update.isPending}
            onTest={() => void testSaved()}
            onEdit={() => setIsEditing(true)}
            onToggleActive={(isActive) => void toggleActive(isActive)}
            onDelete={() => setIsDeleting(true)}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack gap={spacing.md}>
            {stats.data && <ReviewStatsCard stats={stats.data} />}
            <Card withBorder shadow="sm" radius="lg" padding="lg">
              <Stack gap={spacing.sm}>
                {howItWorks.map((step) => (
                  <Stack key={step.title} gap={2}>
                    <Text size="sm" fw={600}>
                      {step.title}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {step.body}
                    </Text>
                  </Stack>
                ))}
              </Stack>
            </Card>
          </Stack>
        </Grid.Col>
      </Grid>
    );
  }

  return (
    <BaseScreen
      title={t('classification.title', 'Category suggestions')}
      isLoading={isLoading}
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
      <Stack maw={1100} mx="auto" gap={spacing.md} pb={spacing.xl}>
        {!isLoading && renderContent()}
      </Stack>

      <DeleteDialogConfirmation
        isOpen={isDeleting}
        onClose={() => setIsDeleting(false)}
        onConfirm={() => void remove()}
        title={t('classification.delete', 'Delete connection')}
        message={t(
          'classification.deleteHelp',
          'This deletes the saved credentials and removes pending suggestions from this service. Your review history stays.',
        )}
      />
    </BaseScreen>
  );
}
