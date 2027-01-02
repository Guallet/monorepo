import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { useBankOperation } from '@guallet/api-react';
import { useState } from 'react';

/** Starts work in the server, and follows it until it ends. */
export function useBankTask(connectionId: string) {
  const { start, job, busy } = useBankOperation(connectionId);
  const [startError, setStartError] = useState<string | null>(null);

  async function run(request: Parameters<typeof start.mutateAsync>[0]) {
    setStartError(null);
    try {
      await onlineOnly(() => start.mutateAsync(request));
    } catch (error) {
      setStartError(
        changeErrorMessage(
          error,
          'Couldn’t start the operation. Please try again.',
        ),
      );
    }
  }

  return {
    run,
    /** Nothing else may start: the work goes on, or its result is unknown. */
    isLocked: busy || job.isError,
    status: { job: job.data, isBusy: busy, isUnknown: job.isError, startError },
    refetchStatus: () => void job.refetch(),
  };
}
