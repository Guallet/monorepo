import { Alert, Button, Stack } from '@mantine/core';
import type { StackProps } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

interface OAuthErrorStateProps extends StackProps {
  message: string;
}

export function OAuthErrorState({
  message,
  ...props
}: Readonly<OAuthErrorStateProps>) {
  const { t } = useTranslation();

  return (
    <Stack {...props}>
      <Alert
        color="red"
        icon={<IconAlertCircle />}
        title={t('oauth.error.title', 'Unable to connect')}
      >
        {message}
      </Alert>
      <Button component={Link} to="/dashboard" variant="default">
        {t('oauth.error.goToDashboard', 'Go to Guallet')}
      </Button>
    </Stack>
  );
}
