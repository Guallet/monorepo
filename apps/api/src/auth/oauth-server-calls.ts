import { randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Better Auth's OAuth provider checks `clientPrivileges` on every client
 * write, whether it comes from a browser or from this API's own
 * `auth.api.*` calls, and only passes the request headers. Browsers must
 * never create, change or delete clients directly, while the Developer apps
 * endpoints must. So server-side calls carry this header with a secret that
 * is generated at startup and never leaves the process.
 */
const SERVER_CALL_HEADER = 'x-guallet-server-call';
const SERVER_CALL_SECRET = Buffer.from(randomBytes(32).toString('base64url'));

/**
 * Headers for an `auth.api.*` call made on behalf of the signed-in user:
 * the user's own headers (for their session) plus the server-call marker.
 * Any marker the browser sent is replaced.
 */
export function serverCallHeaders(userHeaders: Headers): Headers {
  const headers = new Headers(userHeaders);
  headers.set(SERVER_CALL_HEADER, SERVER_CALL_SECRET.toString());
  return headers;
}

/** Whether the headers come from `serverCallHeaders` in this process. */
export function isServerCall(headers: Headers | undefined): boolean {
  const value = headers?.get(SERVER_CALL_HEADER);
  if (!value) {
    return false;
  }
  const received = Buffer.from(value);
  return (
    received.length === SERVER_CALL_SECRET.length &&
    timingSafeEqual(received, SERVER_CALL_SECRET)
  );
}

/**
 * `clientPrivileges`: anyone signed in may read a client's public details
 * (the consent page does); every other action needs a server-side call.
 */
export const oauthClientPrivileges = ({
  action,
  headers,
}: {
  action: string;
  headers?: Headers;
}): boolean => action === 'read' || isServerCall(headers);

/** `resourcePrivileges`: linking clients to resources is server-side only. */
export const oauthResourcePrivileges = ({
  headers,
}: {
  headers?: Headers;
}): boolean => isServerCall(headers);
