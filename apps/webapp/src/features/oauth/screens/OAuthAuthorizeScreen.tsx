import {
  Alert,
  Button,
  Card,
  Center,
  Loader,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@guallet/auth';
import { authClient } from '@/auth/auth';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { OAuthClientSummary } from '../components/OAuthClientSummary';
import { OAuthErrorState } from '../components/OAuthErrorState';
import { useOAuthClient } from '../hooks/useOAuthClient';
import { useOAuthStep } from '../hooks/useOAuthStep';
import {
  parseOAuthRequest,
  readSignedOAuthQuery,
} from '../models/signedOAuthQuery';

/**
 * Better Auth's `loginPage` for MCP clients. Sends the user through the normal
 * sign-in when needed, then confirms which account the app should use.
 */
export function OAuthAuthorizeScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isLoading, isAuthenticated, logout } = useAuth();
  const { data: session } = authClient.useSession();
  const oauthQuery = readSignedOAuthQuery('authorize');
  const request = oauthQuery ? parseOAuthRequest(oauthQuery) : null;
  const { data: client } = useOAuthClient(
    isAuthenticated ? request?.clientId : undefined,
  );
  const step = useOAuthStep(oauthQuery);

  if (!request || request.expired) {
    return (
      <AuthLayout>
        <OAuthErrorState
          message={t(
            'oauth.authorize.expired',
            'This connection request is missing or has expired. Start again from the app you are connecting.',
          )}
        />
      </AuthLayout>
    );
  }

  if (isLoading) {
    return (
      <Center h="100vh">
        <Loader />
      </Center>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" search={{ redirect: '/oauth/authorize' }} />;
  }

  const handleSwitchAccount = async () => {
    await logout();
    await navigate({ to: '/login', search: { redirect: '/oauth/authorize' } });
  };

  return (
    <AuthLayout>
      <Stack>
        <Title order={2}>
          {t('oauth.authorize.title', 'Connect an app to Guallet')}
        </Title>
        <Card>
          <OAuthClientSummary
            clientId={request.clientId}
            client={client}
            redirectHost={request.redirectHost}
          />
        </Card>
        <Text>
          {t('oauth.authorize.signedInAs', 'You are signed in as {{email}}.', {
            email: session?.user.email ?? '',
          })}
        </Text>
        {step.error && (
          <Alert color="red" icon={<IconAlertCircle />}>
            {step.error.message}
          </Alert>
        )}
        <Button
          loading={step.isPending}
          onClick={() =>
            step.mutate({
              endpoint: '/oauth2/continue',
              body: { selected: true },
            })
          }
        >
          {t('oauth.authorize.continue', 'Continue')}
        </Button>
        <Button
          variant="default"
          disabled={step.isPending}
          onClick={handleSwitchAccount}
        >
          {t('oauth.authorize.switchAccount', 'Use a different account')}
        </Button>
      </Stack>
    </AuthLayout>
  );
}
