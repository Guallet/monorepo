import { ReactNode, useState } from 'react';
import {
  Anchor,
  Button,
  Card,
  CardProps,
  CloseButton,
  Flex,
  Group,
  Progress,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import {
  useClassificationMutations,
  useClassificationRun,
  useDecisionConnection,
} from '@guallet/api-react';
import { Link } from '@tanstack/react-router';
import type { ClassificationRunDto } from '@guallet/api-client';
import { useTheme } from '@guallet/ui-react';
import {
  IconAlertTriangle,
  IconInbox,
  IconListSearch,
  IconRefresh,
} from '@tabler/icons-react';
import { connectionHealth } from '../hooks/useConnectionStatusText';

interface InboxReviewBannerProps extends Omit<CardProps, 'children'> {
  totalCount: number;
}

/**
 * Summarises what is waiting in the inbox and lets the user ask the connected
 * suggestion service to look at it, with live progress while it works.
 */
export function InboxReviewBanner({
  totalCount,
  ...props
}: Readonly<InboxReviewBannerProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { connection } = useDecisionConnection();
  const { run } = useClassificationMutations();
  const [runId, setRunId] = useState<string>();
  const progress = useClassificationRun(runId);

  const health = connection ? connectionHealth(connection) : null;
  const canSuggest = health === 'active';
  const result = progress.data;
  const total = result ? result.processed + result.queued : 0;
  const isRunning =
    run.isPending || Boolean(runId && !result?.complete && !progress.isError);
  // The run keeps going on the server even when progress cannot be loaded, so
  // retry reading it rather than starting another run.
  const progressFailed = Boolean(runId && progress.isError);

  function startRun() {
    run.mutate(
      { scope: 'inbox' },
      { onSuccess: (created) => setRunId(created.runId) },
    );
  }

  function resultSummary(run: ClassificationRunDto, checkable: number) {
    if (!run.complete) {
      return t(
        'classification.banner.progress',
        'Checked {{processed}} of {{total}} · {{suggested}} suggested so far',
        {
          processed: run.processed,
          total: checkable,
          suggested: run.suggested,
        },
      );
    }
    if (run.suggested === 0) {
      return t(
        'classification.banner.doneNone',
        'Finished: no new suggestions this time.',
      );
    }
    return t('classification.banner.done', {
      count: run.suggested,
      defaultValue_one:
        'Finished: {{count}} new suggestion is ready to review.',
      defaultValue_other:
        'Finished: {{count}} new suggestions are ready to review.',
    });
  }

  function subtitle(): ReactNode {
    if (!connection) {
      return (
        <>
          {t(
            'classification.banner.rulesOnly',
            'Your rules suggest categories where they match.',
          )}{' '}
          <Anchor component={Link} to="/settings/classification" size="sm">
            {t('classification.banner.connect', 'Get suggestions for the rest')}
          </Anchor>
        </>
      );
    }
    if (health === 'attention') {
      return (
        <>
          {t(
            'classification.banner.attention',
            '{{name}} needs attention, so only your rules are suggesting categories.',
            { name: connection.displayName },
          )}{' '}
          <Anchor component={Link} to="/settings/classification" size="sm">
            {t('classification.banner.review', 'Review connection')}
          </Anchor>
        </>
      );
    }
    if (health === 'paused') {
      return t(
        'classification.banner.paused',
        'Suggestions from {{name}} are paused. Your rules still suggest categories.',
        { name: connection.displayName },
      );
    }
    return t(
      'classification.banner.active',
      'Your rules run first, then {{name}} suggests categories for the rest.',
      { name: connection.displayName },
    );
  }

  return (
    <Card withBorder shadow="sm" radius="lg" padding="md" {...props}>
      <Stack gap={spacing.sm}>
        <Flex
          direction={{ base: 'column', sm: 'row' }}
          justify="space-between"
          align={{ base: 'stretch', sm: 'center' }}
          gap={spacing.md}
        >
          <Group
            gap={spacing.md}
            wrap="nowrap"
            align="flex-start"
            style={{ flex: 1, minWidth: 0 }}
          >
            <ThemeIcon
              size={40}
              radius="md"
              variant="light"
              color={health === 'attention' ? 'error' : 'primary'}
            >
              {health === 'attention' ? (
                <IconAlertTriangle size={24} strokeWidth={1.5} />
              ) : (
                <IconInbox size={24} strokeWidth={1.5} />
              )}
            </ThemeIcon>
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Text fw={600}>
                {t('classification.banner.title', {
                  count: totalCount,
                  defaultValue_one: '{{count}} transaction to review',
                  defaultValue_other: '{{count}} transactions to review',
                })}
              </Text>
              <Text size="sm" c="dimmed">
                {subtitle()}
              </Text>
            </Stack>
          </Group>
          {canSuggest && !runId && (
            <Button
              variant="light"
              leftSection={<IconListSearch size={16} strokeWidth={1.5} />}
              // Stays busy until the first progress response, so a second
              // click cannot start a duplicate run.
              loading={isRunning}
              onClick={startRun}
              style={{ flexShrink: 0 }}
            >
              {t('classification.run', 'Suggest categories')}
            </Button>
          )}
          {progressFailed && (
            <Button
              variant="light"
              leftSection={<IconRefresh size={16} strokeWidth={1.5} />}
              loading={progress.isFetching}
              onClick={() => void progress.refetch()}
              style={{ flexShrink: 0 }}
            >
              {t('classification.banner.retryProgress', 'Check progress again')}
            </Button>
          )}
          {(result?.complete || progressFailed) && (
            <CloseButton
              aria-label={t('classification.banner.close', 'Close summary')}
              onClick={() => setRunId(undefined)}
              style={{ alignSelf: 'flex-end' }}
            />
          )}
        </Flex>

        {result && (
          <Stack gap={spacing.xs} role="status">
            {!result.complete && (
              <Progress
                aria-label={t(
                  'classification.banner.progressLabel',
                  'Review progress',
                )}
                value={total ? (result.processed / total) * 100 : 0}
                size="sm"
                radius="xl"
                animated={isRunning}
              />
            )}
            <Text size="sm" c="dimmed">
              {resultSummary(result, total)}
              {result.failed > 0 &&
                ` ${t('classification.banner.failed', {
                  count: result.failed,
                  defaultValue_one: '{{count}} could not be checked.',
                  defaultValue_other: '{{count}} could not be checked.',
                })}`}
            </Text>
          </Stack>
        )}

        {run.isError && (
          <Text size="sm" c="error">
            {t(
              'classification.runError',
              'Could not check the inbox. Refresh and try again.',
            )}
          </Text>
        )}
        {progressFailed && (
          <Text size="sm" c="error">
            {t(
              'classification.banner.progressError',
              'Could not load progress. Suggestions keep arriving in the inbox.',
            )}
          </Text>
        )}
      </Stack>
    </Card>
  );
}
