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
    storeSignedOAuthQuery(step as OAuthStep, query);
  }
}

export function readSignedOAuthQuery(step: OAuthStep): string | null {
  return sessionStorage.getItem(STORAGE_PREFIX + step);
}

export function clearSignedOAuthQueries(): void {
  sessionStorage.removeItem(`${STORAGE_PREFIX}authorize`);
  sessionStorage.removeItem(`${STORAGE_PREFIX}consent`);
}

/**
 * The signed query is not a secret: it is the authorization request already
 * in the page URL (client id, redirect URI, scope, state, PKCE challenge and
 * Better Auth's signature), with no credential or token.
 */
export function storeSignedOAuthQuery(step: OAuthStep, query: string): void {
  sessionStorage.setItem(STORAGE_PREFIX + step, query);
}

export interface OAuthRequestDetails {
  clientId: string;
  scopes: string[];
  /**
   * Where the client sends the user back: the redirect URI's host, or the
   * scheme and path of a native app URI that has no host.
   */
  redirectTarget: string | null;
  expired: boolean;
  /** The client asked for a fresh sign-in (`prompt=login`). */
  promptLogin: boolean;
  /** The client's `max_age` in seconds, if any. */
  maxAge: number | null;
  /** When Better Auth signed this request, in milliseconds. */
  issuedAt: number | null;
}

export function parseOAuthRequest(query: string): OAuthRequestDetails | null {
  const params = new URLSearchParams(query);
  const clientId = params.get('client_id');
  if (!clientId) {
    return null;
  }

  const expiresAt = Number(params.get('exp'));
  const maxAge = Number(params.get('max_age') ?? Number.NaN);
  const issuedAt = Number(params.get('ba_iat') ?? Number.NaN);

  return {
    clientId,
    scopes: (params.get('scope') ?? '').split(' ').filter(Boolean),
    redirectTarget: describeRedirect(params.get('redirect_uri')),
    expired: Number.isFinite(expiresAt) && expiresAt * 1000 < Date.now(),
    promptLogin: (params.get('prompt') ?? '').split(' ').includes('login'),
    maxAge: Number.isInteger(maxAge) && maxAge >= 0 ? maxAge : null,
    issuedAt: Number.isFinite(issuedAt) && issuedAt > 0 ? issuedAt : null,
  };
}

function describeRedirect(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.host || `${url.protocol}${url.pathname}`;
  } catch {
    return null;
  }
}

/**
 * Whether the request needs a sign-in newer than the current session.
 *
 * Better Auth only clears `prompt=login` when the sign-in request carries the
 * signed query, which the shared sign-in screens do not send. So the authorize
 * screen asks for a fresh sign-in itself and, once the session is newer than
 * the request, goes straight to consent, whose endpoint accepts a fresh
 * session as satisfying the prompt.
 *
 * - `none`: the current session is good enough.
 * - `signInAgain`: the user must sign in again.
 * - `satisfied`: the user signed in after the request was made.
 */
export function freshSignInRequirement(
  request: OAuthRequestDetails,
  sessionCreatedAt: Date | string | undefined,
  now = Date.now(),
): 'none' | 'signInAgain' | 'satisfied' {
  const createdAt = sessionCreatedAt ? new Date(sessionCreatedAt).getTime() : 0;
  const maxAgeExceeded =
    request.maxAge !== null && now - createdAt > request.maxAge * 1000;
  if (!request.promptLogin && !maxAgeExceeded) {
    return 'none';
  }
  return request.issuedAt !== null && createdAt >= request.issuedAt
    ? 'satisfied'
    : 'signInAgain';
}
