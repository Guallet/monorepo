import {
  Button,
  Card,
  Center,
  Group,
  Loader,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { Navigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useOAuthAppInfo } from '@guallet/api-react';
import { useAuth } from '@guallet/auth';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { OAuthAppInfoErrorAlert } from '../components/OAuthAppInfoErrorAlert';
import { OAuthClientSummary } from '../components/OAuthClientSummary';
import { OAuthErrorState } from '../components/OAuthErrorState';
import { OAuthScopeList } from '../components/OAuthScopeList';
import { OAuthStepErrorAlert } from '../components/OAuthStepErrorAlert';
import { OAuthUnverifiedAppNotice } from '../components/OAuthUnverifiedAppNotice';
import { useOAuthStep } from '../hooks/useOAuthStep';
import { isWriteScope } from '../models/oauthScopes';
import {
  parseOAuthRequest,
  readSignedOAuthQuery,
} from '../models/signedOAuthQuery';

/** Better Auth's `consentPage`: the user approves or denies the scopes. */
export function OAuthConsentScreen() {
  const { t } = useTranslation();
  const { isLoading, isAuthenticated } = useAuth();
  const oauthQuery = readSignedOAuthQuery('consent');
  const request = oauthQuery ? parseOAuthRequest(oauthQuery) : null;
  const {
    appInfo,
    isLoading: isClientLoading,
    isFetching: isClientFetching,
    refetch: refetchAppInfo,
  } = useOAuthAppInfo(isAuthenticated ? request?.clientId : undefined);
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

  if (isLoading || isClientLoading) {
    return (
      <Center h="100vh">
        <Loader />
      </Center>
    );
  }

  if (!isAuthenticated) {
    // The authorization server only shows consent to a signed-in user; a
    // session that ended in between means starting over.
    return <Navigate to="/login" search={{ redirect: '/dashboard' }} />;
  }

  const name = appInfo?.name || request.clientId;
  const readsForAi = request.scopes.includes('guallet:read');
  const changesData = request.scopes.some(isWriteScope);

  return (
    <AuthLayout>
      <Stack>
        <Title order={2}>
          {t('oauth.consent.title', 'Allow access to your Guallet data?')}
        </Title>
        {appInfo?.userRegistered && (
          <OAuthUnverifiedAppNotice appInfo={appInfo} />
        )}
        {!appInfo && (
          <OAuthAppInfoErrorAlert
            isRetrying={isClientFetching}
            onRetry={() => void refetchAppInfo()}
          />
        )}
        <Card>
          <Stack>
            <OAuthClientSummary
              clientId={request.clientId}
              appInfo={appInfo}
              redirectTarget={request.redirectTarget}
            />
            <Text size="sm" fw={500}>
              {t('oauth.consent.wantsTo', '{{name}} wants to:', { name })}
            </Text>
            <OAuthScopeList scopes={request.scopes} />
          </Stack>
        </Card>
        <Text size="sm" c="dimmed">
          {readsForAi
            ? t(
                'oauth.consent.aiNotice',
                'The app and the AI model it uses will be able to read this data, including individual transactions. Only allow apps you trust.',
              )
            : t(
                'oauth.consent.apiNotice',
                'The app will be able to use your data as listed above until you disconnect it in Settings → Connected apps.',
              )}
          {changesData &&
            ` ${t(
              'oauth.consent.writeNotice',
              'Changes it makes are saved to your account like your own.',
            )}`}
        </Text>
        <OAuthStepErrorAlert error={step.error} />
        <Group grow>
          <Button
            variant="default"
            disabled={step.isPending}
            onClick={() =>
              step.mutate({
                endpoint: '/oauth2/consent',
                body: { accept: false },
              })
            }
          >
            {t('oauth.consent.deny', 'Deny')}
          </Button>
          {/* Without the app's details the user cannot know who asks, or see
              the unverified app warning. Denying stays possible. */}
          <Button
            disabled={!appInfo}
            loading={step.isPending}
            onClick={() =>
              step.mutate({
                endpoint: '/oauth2/consent',
                body: { accept: true },
              })
            }
          >
            {t('oauth.consent.allow', 'Allow')}
          </Button>
        </Group>
      </Stack>
    </AuthLayout>
  );
}
