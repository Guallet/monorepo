import { ApiError } from '../GualletClient';

/** What an account is linked to that keeps its type or currency. */
export type AccountConflict = 'property' | 'savingGoal';

/** Why the server refused to update an account, or null for other errors. */
export async function getAccountConflict(
  error: unknown,
): Promise<AccountConflict | null> {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const { code } = await error.readBody<{ code?: string }>();
  return code === 'account_in_shared_goal' ? 'savingGoal' : 'property';
}
