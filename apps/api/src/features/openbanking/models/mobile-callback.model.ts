import { isUUID } from 'class-validator';

/** Where the mobile app asks to return to after the bank's page. */
export const MOBILE_CALLBACK_URL = 'guallet://bank-connections/callback';

/**
 * Banks only return to web pages, so for the app they return to this page of
 * the API, which opens the app.
 */
export const MOBILE_CALLBACK_PATH = 'openbanking/mobile-callback';

export type MobileCallbackQuery = {
  connectionId?: unknown;
  authorizationId?: unknown;
  error?: unknown;
};

/**
 * The page is public: it only passes on the two IDs, which are useless without
 * the session of their owner, and whether the bank reported a problem.
 */
export function getMobileCallbackUrl(query: MobileCallbackQuery): string {
  const params = new URLSearchParams();
  const { connectionId, authorizationId, error } = query;
  if (isUUID(connectionId)) params.set('connectionId', String(connectionId));
  if (isUUID(authorizationId))
    params.set('authorizationId', String(authorizationId));
  if (typeof error === 'string' && error)
    params.set('result', /cancel/i.test(error) ? 'cancelled' : 'failed');
  return `${MOBILE_CALLBACK_URL}?${params}`;
}
