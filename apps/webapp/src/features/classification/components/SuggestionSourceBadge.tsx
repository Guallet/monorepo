import { Badge, BadgeProps, Tooltip } from '@mantine/core';
import { IconListCheck, IconPlugConnected } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface SuggestionSourceBadgeProps extends BadgeProps {
  source: 'rule' | 'service';
  serviceName?: string;
  confidence?: number | null;
}

/** Says where an inbox category suggestion came from, so users can judge it. */
export function SuggestionSourceBadge({
  source,
  serviceName,
  confidence,
  ...props
}: Readonly<SuggestionSourceBadgeProps>) {
  const { t } = useTranslation();

  if (source === 'rule') {
    return (
      <Tooltip
        label={t(
          'classification.badge.ruleTooltip',
          'One of your categorisation rules matched this transaction',
        )}
      >
        <Badge
          size="sm"
          tt="none"
          variant="light"
          color="primary"
          leftSection={<IconListCheck size={12} strokeWidth={2} />}
          {...props}
        >
          {t('classification.badge.rule', 'Rule')}
        </Badge>
      </Tooltip>
    );
  }

  const fallbackName = t(
    'classification.badge.serviceFallback',
    'your service',
  );
  const score =
    confidence === null || confidence === undefined
      ? null
      : `${Math.round(confidence * 100)}%`;

  return (
    <Tooltip
      multiline
      w={260}
      label={t(
        'classification.badge.serviceTooltip',
        'Suggested by {{name}}. The score is the service’s own estimate, not measured accuracy.',
        {
          name: serviceName ?? fallbackName,
        },
      )}
    >
      <Badge
        size="sm"
        tt="none"
        variant="light"
        color="gray"
        leftSection={<IconPlugConnected size={12} strokeWidth={2} />}
        style={{ fontVariantNumeric: 'tabular-nums' }}
        {...props}
      >
        {score
          ? t(
              'classification.badge.serviceWithScore',
              'Suggested · {{score}}',
              {
                score,
              },
            )
          : t('classification.badge.service', 'Suggested')}
      </Badge>
    </Tooltip>
  );
}
