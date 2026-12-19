/**
 * Better Auth redirects to the OAuth sign-in and consent pages with a signed
 * copy of the authorization request in the query string. The same string must
 * be sent back verbatim as `oauth_query`, so it is captured from
 * `window.location` before the router can normalise the URL, and kept in
 * session storage so it survives the sign-in detour (email code, Google).
 */
export type OAuthStep = 'authorize' | 'consent';

const STORAGE_PREFIX = 'guallet.oauth.';
const SIGNED_PARAM_NAMES = 'ba_param';

/** Keeps only the signed parameters, as Better Auth's own client does. */
export function extractSignedOAuthQuery(search: string): string | null {
  const params = new URLSearchParams(search);
  const signedNames = new Set(params.getAll(SIGNED_PARAM_NAMES));
  if (!params.has('sig') || signedNames.size === 0) {
    return null;
  }

  const signed = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    if (key === 'sig' || key === SIGNED_PARAM_NAMES || signedNames.has(key)) {
      signed.append(key, value);
    }
  }
  return signed.toString();
}

/** Call once at startup, before the router renders. */
export function captureSignedOAuthQuery(location: Location): void {
  const step = location.pathname.match(
    /^\/oauth\/(authorize|consent)\/?$/,
  )?.[1];
  if (!step) {
    return;
  }

  const query = extractSignedOAuthQuery(location.search);
  if (query) {
    sessionStorage.setItem(STORAGE_PREFIX + step, query);
  }
}

export function readSignedOAuthQuery(step: OAuthStep): string | null {
  return sessionStorage.getItem(STORAGE_PREFIX + step);
}

export function clearSignedOAuthQueries(): void {
  sessionStorage.removeItem(`${STORAGE_PREFIX}authorize`);
  sessionStorage.removeItem(`${STORAGE_PREFIX}consent`);
}

export interface OAuthRequestDetails {
  clientId: string;
  scopes: string[];
  redirectHost: string | null;
  expired: boolean;
}

export function parseOAuthRequest(query: string): OAuthRequestDetails | null {
  const params = new URLSearchParams(query);
  const clientId = params.get('client_id');
  if (!clientId) {
    return null;
  }

  const expiresAt = Number(params.get('exp'));
  let redirectHost: string | null = null;
  try {
    redirectHost = new URL(params.get('redirect_uri') ?? '').host || null;
  } catch {
    redirectHost = null;
  }

  return {
    clientId,
    scopes: (params.get('scope') ?? '').split(' ').filter(Boolean),
    redirectHost,
    expired: Number.isFinite(expiresAt) && expiresAt * 1000 < Date.now(),
  };
}
