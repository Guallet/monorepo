import { ApiError } from '@guallet/api-client';

/** Why an import was not started. */
export async function importErrorMessage(error: unknown): Promise<string> {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return 'Too many imports. Nothing was imported. Wait a minute and try again.';
    }
    const reason = await error.readDetail();
    if (reason) return reason;
  }
  return error instanceof Error ? error.message : 'Could not start the import.';
}
