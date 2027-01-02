import {
  InstitutionButton,
  InstitutionCard,
  InstitutionText,
} from '@/features/institutions/components/InstitutionUi';
import type { BankJobStatusDto } from '@guallet/api-client';
import { useTheme } from '@guallet/luna-mobile';
import { ActivityIndicator } from 'react-native';

interface BankTaskStatusProps {
  job?: BankJobStatusDto;
  isBusy: boolean;
  /** The status could not be read: the work may go on in the server. */
  isUnknown: boolean;
  startError?: string | null;
  onRetry: () => void;
}

function getSuccessMessage({ operation }: BankJobStatusDto): string {
  switch (operation) {
    case 'import':
      return 'Your accounts are in Guallet.';
    case 'sync':
      return 'Your accounts are up to date.';
    default:
      return 'The list of accounts is up to date.';
  }
}

export function BankTaskStatus({
  job,
  isBusy,
  isUnknown,
  startError,
  onRetry,
}: Readonly<BankTaskStatusProps>) {
  const { colors } = useTheme();

  if (startError) return <InstitutionText error>{startError}</InstitutionText>;
  if (isUnknown) {
    return (
      <InstitutionCard>
        <InstitutionText error>
          Couldn’t check the operation. It may still be running.
        </InstitutionText>
        <InstitutionButton variant="outline" onClick={onRetry}>
          Check again
        </InstitutionButton>
      </InstitutionCard>
    );
  }
  if (isBusy) {
    return (
      <InstitutionCard>
        <ActivityIndicator color={colors.accent.primary} />
        <InstitutionText secondary>
          Working with your bank provider. This can take a few minutes…
        </InstitutionText>
      </InstitutionCard>
    );
  }
  if (!job) return null;
  if (job.status === 'failed') {
    return (
      <InstitutionText error>
        {job.error ??
          'The operation failed. Check your provider and try again.'}
      </InstitutionText>
    );
  }
  if (job.result?.errors?.length) {
    return (
      <InstitutionText error>
        Some accounts couldn’t be synced. Check them with your provider and try
        again.
      </InstitutionText>
    );
  }
  return <InstitutionText>{getSuccessMessage(job)}</InstitutionText>;
}
