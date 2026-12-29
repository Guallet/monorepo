import { Badge, BadgeProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { ConnectionHealth } from '../hooks/useConnectionStatusText';

interface ConnectionStatusBadgeProps extends BadgeProps {
  health: ConnectionHealth;
}

export function ConnectionStatusBadge({
  health,
  ...props
}: Readonly<ConnectionStatusBadgeProps>) {
  const { t } = useTranslation();

  const variants: Record<ConnectionHealth, { color: string; label: string }> = {
    active: {
      color: 'success',
      label: t('classification.health.active', 'Active'),
    },
    paused: {
      color: 'gray',
      label: t('classification.health.paused', 'Paused'),
    },
    attention: {
      color: 'error',
      label: t('classification.health.attention', 'Needs attention'),
    },
  };
  const variant = variants[health];

  return (
    <Badge variant="light" color={variant.color} tt="none" {...props}>
      {variant.label}
    </Badge>
  );
}
