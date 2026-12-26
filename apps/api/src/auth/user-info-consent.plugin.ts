import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { decodeJwt } from 'jose';

/** The one adapter call this check makes. */
interface ConsentLookup {
  findOne: (query: {
    model: string;
    where: { field: string; value: string }[];
  }) => Promise<unknown>;
}

/**
 * Whether the user still allows the app a userinfo token was issued to.
 *
 * The signature is not checked here: this can only refuse a token, and the
 * endpoint verifies it next. Opaque tokens are left to the endpoint too: it
 * looks them up, and disconnecting an app deletes them.
 */
export async function hasLiveConsent(
  token: string,
  adapter: ConsentLookup,
): Promise<boolean> {
  let claims: { sub?: string; azp?: unknown };
  try {
    claims = decodeJwt(token);
  } catch {
    return true;
  }
  const { sub, azp } = claims;
  if (typeof sub !== 'string' || typeof azp !== 'string') {
    return false;
  }
  const consent = await adapter.findOne({
    model: 'oauthConsent',
    where: [
      { field: 'userId', value: sub },
      { field: 'clientId', value: azp },
    ],
  });
  return Boolean(consent);
}

/**
 * Better Auth's userinfo endpoint accepts an access token until it expires,
 * even after the user disconnects the app. This refuses it at once, as
 * `ApiAuthGuard` does for this API's own endpoints.
 */
export const userInfoConsentPlugin = () =>
  ({
    id: 'guallet-userinfo-consent',
    hooks: {
      before: [
        {
          matcher: (context) => context.path === '/oauth2/userinfo',
          handler: createAuthMiddleware(async (ctx) => {
            const header = ctx.headers?.get('authorization') ?? '';
            const body = ctx.body as { access_token?: unknown } | undefined;
            const token =
              /^\S+ +(\S+)$/.exec(header.trim())?.[1] ?? body?.access_token;
            if (typeof token !== 'string') {
              return;
            }
            if (!(await hasLiveConsent(token, ctx.context.adapter))) {
              throw new APIError(
                'UNAUTHORIZED',
                {
                  error: 'invalid_token',
                  error_description: 'The user no longer allows this app',
                },
                { 'WWW-Authenticate': 'Bearer error="invalid_token"' },
              );
            }
          }),
        },
      ],
    },
  }) satisfies BetterAuthPlugin;
