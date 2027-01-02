import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import type { UpdateTransactionRequest } from '@guallet/api-client';
import { useTransactionMutations } from '@guallet/api-react';
import { useToast } from '@guallet/luna-mobile';

/**
 * Saves a small change to a transaction and says how it went. Toasts wait while
 * a sheet is open, so an open one should show the error itself with `onError`.
 */
export function useQuickSave() {
  const { updateTransactionMutation } = useTransactionMutations();
  const toast = useToast();

  return async function save(
    id: string,
    request: Pick<UpdateTransactionRequest, 'categoryId' | 'notes'>,
    message: string,
    onError: (message: string) => void = toast.error,
  ): Promise<boolean> {
    try {
      await onlineOnly(() =>
        updateTransactionMutation.mutateAsync({ id, request }),
      );
      toast.success(message);
      return true;
    } catch (error) {
      onError(
        changeErrorMessage(
          error,
          'Couldn’t save the transaction. Please try again.',
        ),
      );
      return false;
    }
  };
}
