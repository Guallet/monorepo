import { onlineManager } from '@guallet/api-react';

class OfflineError extends Error {}

/**
 * Runs a change, or fails at once without a connection. TanStack Query would
 * hold the change until the phone is online, with the screen waiting for it.
 */
export async function onlineOnly<T>(change: () => Promise<T>): Promise<T> {
  if (!onlineManager.isOnline()) throw new OfflineError('Offline');
  return await change();
}

/** The message for a change that failed. */
export const changeErrorMessage = (error: unknown, message: string): string =>
  error instanceof OfflineError
    ? 'You’re offline. Connect to the internet and try again.'
    : message;
