import {
  Button,
  Card,
  Center,
  Loader,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@guallet/auth';
import { authClient } from '@/auth/auth';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { OAuthClientSummary } from '../components/OAuthClientSummary';
import { OAuthErrorState } from '../components/OAuthErrorState';
import { OAuthStepErrorAlert } from '../components/OAuthStepErrorAlert';
import { useOAuthClient } from '../hooks/useOAuthClient';
import { useOAuthStep } from '../hooks/useOAuthStep';
import {
  freshSignInRequirement,
  parseOAuthRequest,
  readSignedOAuthQuery,
  storeSignedOAuthQuery,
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

  const signIn = freshSignInRequirement(request, session?.session.createdAt);

  const handleSwitchAccount = async () => {
    const result = await logout();
    if (!result.success) {
      notifications.show({
        color: 'red',
        message: t(
          'oauth.authorize.signOutFailed',
          'We could not sign you out. Try again.',
        ),
      });
      return;
    }
    await navigate({ to: '/login', search: { redirect: '/oauth/authorize' } });
  };

  const handleContinue = async () => {
    if (signIn === 'signInAgain') {
      await handleSwitchAccount();
      return;
    }
    if (signIn === 'satisfied' && oauthQuery) {
      // The continue endpoint would send the user back here; the consent
      // endpoint accepts the fresh session for `prompt=login`.
      storeSignedOAuthQuery('consent', oauthQuery);
      await navigate({ to: '/oauth/consent' });
      return;
    }
    step.mutate({ endpoint: '/oauth2/continue', body: { selected: true } });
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
            redirectTarget={request.redirectTarget}
          />
        </Card>
        <Text>
          {t('oauth.authorize.signedInAs', 'You are signed in as {{email}}.', {
            email: session?.user.email ?? '',
          })}
        </Text>
        {signIn === 'signInAgain' && (
          <Text size="sm" c="dimmed">
            {t(
              'oauth.authorize.signInAgainNotice',
              'This app asks you to sign in again before connecting.',
            )}
          </Text>
        )}
        <OAuthStepErrorAlert error={step.error} />
        <Button loading={step.isPending} onClick={handleContinue}>
          {signIn === 'signInAgain'
            ? t('oauth.authorize.signInAgain', 'Sign in again')
            : t('oauth.authorize.continue', 'Continue')}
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
