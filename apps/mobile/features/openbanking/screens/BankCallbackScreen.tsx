import { AppScreen } from '@/components/layout/AppScreen';
import { InstitutionState } from '@/features/institutions/components/InstitutionUi';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import {
  useBankConnectionMutations,
  useBankConnections,
  useBankJob,
} from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

interface BankCallbackScreenProps {
  connectionId?: string;
  authorizationId?: string;
  /** What the bank reported, if the access was not approved. */
  result?: string;
}

/** Where the user returns after the page of the bank. */
export function BankCallbackScreen({
  connectionId,
  authorizationId,
  result,
}: Readonly<BankCallbackScreenProps>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const connections = useBankConnections();
  const { mutateAsync: complete } =
    useBankConnectionMutations().completeAuthorization;
  const [jobId, setJobId] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const job = useBankJob(connectionId, jobId);
  const providerId = connections.data?.find(
    ({ id }) => id === connectionId,
  )?.providerId;

  const confirm = useCallback(async () => {
    if (!connectionId || !authorizationId) return;
    setError(null);
    setJobId(undefined);
    try {
      // The server accepts the same one again.
      const accepted = await onlineOnly(() =>
        complete({ id: connectionId, authorizationId }),
      );
      setJobId(accepted.jobId);
    } catch (cause) {
      setError(
        changeErrorMessage(
          cause,
          'The bank hasn’t confirmed the access. Finish it with your bank, or start again.',
        ),
      );
    }
  }, [complete, connectionId, authorizationId]);

  const isConfirmed = useRef(false);
  useEffect(() => {
    // A bank app can return here by itself, with its page still open.
    if (Platform.OS === 'ios') WebBrowser.dismissAuthSession();
    if (result || isConfirmed.current) return;
    isConfirmed.current = true;
    void confirm();
  }, [confirm, result]);

  function goBack() {
    if (providerId) {
      router.dismissTo(`/bank-connections/${providerId}`);
      return;
    }
    router.dismissTo('/bank-connections');
  }

  function chooseAccounts() {
    if (!providerId) {
      goBack();
      return;
    }
    // From a cold start there is nothing under this screen.
    router.dismissTo(`/bank-connections/${providerId}`);
    router.push(`/bank-connections/${providerId}/accounts`);
  }

  function renderState() {
    if (result === 'cancelled') {
      return (
        <InstitutionState
          title="Bank not connected"
          body="You cancelled the access on the page of the bank."
          action="Back to the connection"
          onAction={goBack}
        />
      );
    }
    if (result) {
      return (
        <InstitutionState
          title="Bank not connected"
          body="The bank reported a problem. Wait a moment and start again."
          action="Back to the connection"
          onAction={goBack}
        />
      );
    }
    if (!connectionId || !authorizationId) {
      return (
        <InstitutionState
          title="This link isn’t valid"
          body="Start again from your bank connections."
          action="See bank connections"
          onAction={goBack}
        />
      );
    }
    if (error) {
      return (
        <InstitutionState
          title="Couldn’t confirm the access"
          body={error}
          action="Try again"
          onAction={() => void confirm()}
        />
      );
    }
    if (job.data?.status === 'completed') {
      if (!providerId) {
        if (connections.isLoading)
          return <InstitutionState title="Loading bank connection…" loading />;
        if (
          connections.data &&
          !connections.isError &&
          !connections.isFetching
        ) {
          return (
            <InstitutionState
              title="Bank connection no longer available"
              action="See bank connections"
              onAction={goBack}
            />
          );
        }
        return (
          <InstitutionState
            title="Couldn’t find the bank connection"
            action="Check again"
            onAction={() => void connections.refetch()}
          />
        );
      }
      return (
        <InstitutionState
          title="Bank connected"
          body="Now choose which accounts to add to Guallet."
          action="Choose accounts"
          onAction={chooseAccounts}
        />
      );
    }
    if (job.data?.status === 'failed') {
      return (
        <InstitutionState
          title="Bank connected, but its accounts didn’t load"
          body={job.data.error}
          action="Try again"
          onAction={() => void confirm()}
        />
      );
    }
    if (job.isError) {
      return (
        <InstitutionState
          title="Couldn’t check the accounts"
          body="Guallet may still be looking for them."
          action="Check again"
          onAction={() => void job.refetch()}
        />
      );
    }
    return (
      <InstitutionState
        title="Looking for your accounts…"
        body="This can take a few minutes."
        loading
      />
    );
  }

  return (
    <AppScreen headerTitle="Connect a bank">
      <View style={{ padding: spacing.md }}>{renderState()}</View>
    </AppScreen>
  );
}
