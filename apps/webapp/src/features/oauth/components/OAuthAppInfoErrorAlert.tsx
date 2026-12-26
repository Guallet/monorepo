import { Alert, Button, Stack, Text } from '@mantine/core';
import type { AlertProps } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface OAuthAppInfoErrorAlertProps extends Omit<AlertProps, 'children'> {
  isRetrying: boolean;
  onRetry: () => void;
}

/** The app's details did not load, so the user cannot allow it yet. */
export function OAuthAppInfoErrorAlert({
  isRetrying,
  onRetry,
  ...props
}: Readonly<OAuthAppInfoErrorAlertProps>) {
  const { t } = useTranslation();

  return (
    <Alert
      color="error"
      icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
      title={t(
        'oauth.consent.appInfoError.title',
        'We could not load the details of this app',
      )}
      {...props}
    >
      <Stack align="flex-start" gap="sm">
        <Text size="sm">
          {t(
            'oauth.consent.appInfoError.message',
            'You can allow access once you can see who created the app. Try again, or deny the request.',
          )}
        </Text>
        <Button
          size="xs"
          variant="default"
          loading={isRetrying}
          onClick={onRetry}
        >
          {t('oauth.consent.appInfoError.retry', 'Try again')}
        </Button>
      </Stack>
    </Alert>
  );
}
