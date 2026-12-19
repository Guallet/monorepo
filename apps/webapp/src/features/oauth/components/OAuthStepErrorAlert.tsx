import { Alert } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { OAuthStepError } from '../hooks/useOAuthStep';

interface OAuthStepErrorAlertProps {
  error: Error | null;
}

/** Shows a translated message for a failed authorization or consent step. */
export function OAuthStepErrorAlert({
  error,
}: Readonly<OAuthStepErrorAlertProps>) {
  const { t } = useTranslation();
  if (!error) {
    return null;
  }

  const message =
    error instanceof OAuthStepError && error.code === 'missingRequest'
      ? t(
          'oauth.authorize.expired',
          'This connection request is missing or has expired. Start again from the app you are connecting.',
        )
      : t(
          'oauth.error.stepFailed',
          'Something went wrong. Try again, or start again from the app you are connecting.',
        );

  return (
    <Alert color="red" icon={<IconAlertCircle />}>
      {message}
    </Alert>
  );
}
