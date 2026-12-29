import { Alert, AlertProps, Button, Group, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface LoadErrorAlertProps extends Omit<AlertProps, 'children'> {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
}

/** Says that data did not load, so it is not mistaken for having none. */
export function LoadErrorAlert({
  message,
  isRetrying,
  onRetry,
  ...props
}: Readonly<LoadErrorAlertProps>) {
  const { t } = useTranslation();

  return (
    <Alert
      color="error"
      icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
      {...props}
    >
      <Group justify="space-between">
        <Text size="sm">{message}</Text>
        <Button
          size="xs"
          variant="default"
          loading={isRetrying}
          onClick={onRetry}
        >
          {t('common.retry', 'Retry')}
        </Button>
      </Group>
    </Alert>
  );
}
