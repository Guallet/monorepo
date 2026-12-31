import { betterAuth } from 'better-auth';
import {
  addOAuthServerContext,
  APIError,
  createAuthMiddleware,
  freshSessionMiddleware,
  getOAuthState,
} from 'better-auth/api';
import { decodeJwt } from 'jose';
import { Pool } from 'pg';
import {
  AuthConfig,
  DatabaseConfig,
  OAuthProviderConfig,
} from 'src/configuration';
import { emailOTP, jwt, magicLink } from 'better-auth/plugins';
import { expo } from '@better-auth/expo';
import { apiKey } from '@better-auth/api-key';
import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { mcp } from '@better-auth/mcp';
import { oauthProvider } from '@better-auth/oauth-provider';
import type {
  OAuthOptions,
  OAuthResourceInput,
  Scope,
} from '@better-auth/oauth-provider';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MCP_OAUTH_SCOPES, MCP_READ_SCOPE } from './mcp-oauth';
import {
  oauthClientPrivileges,
  oauthResourcePrivileges,
} from './oauth-server-calls';
import { API_ACCESS_TOKEN_TTL_SECONDS, API_TOKEN_SCOPES } from './api-scopes';
import {
  API_KEY_PLUGIN_PATHS,
  PERSONAL_TOKEN_EXPIRY_DAYS,
  PERSONAL_TOKEN_LENGTH,
  PERSONAL_TOKEN_MAX_NAME_LENGTH,
  PERSONAL_TOKEN_PREFIX,
  PERSONAL_TOKEN_VISIBLE_START,
} from './personal-access-tokens';
import { onAuthApiError } from './auth-api-error';
import { userInfoConsentPlugin } from './user-info-consent.plugin';
import { parseAcceptLanguage } from 'src/utils/language';

/**
 * The language the client asks for. Emails use it until the user has saved one.
 */
const getAcceptLanguage = (
  source: { headers?: Headers } | null | undefined,
): string | undefined => source?.headers?.get('accept-language') ?? undefined;

/**
 * The language of the app the user signs up in. A social sign-up ends with the
 * browser following a redirect, so its language is kept from when it started.
 */
const getSignUpLanguage = async (
  ctx: { headers?: Headers } | null,
): Promise<string | undefined> => {
  const started = (await getOAuthState())?.serverContext?.acceptLanguage;
  return parseAcceptLanguage(
    typeof started === 'string' ? started : getAcceptLanguage(ctx),
  );
};

export const createAuth = ({
  databaseConfig,
  authConfig,
  eventEmitter,
}: {
  databaseConfig: DatabaseConfig;
  authConfig: AuthConfig;
  eventEmitter?: EventEmitter2;
}) => {
  const database = new Pool({
    host: databaseConfig.host,
    port: databaseConfig.port,
    user: databaseConfig.username,
    password: databaseConfig.password,
    database: databaseConfig.database,
    ssl: databaseConfig.ssl ? { rejectUnauthorized: false } : false,
  });

  return betterAuth({
    appName: 'Guallet',
    // Native Expo requests use this origin while the Expo plugin proxies OAuth
    // callbacks back to the app's custom URL scheme.
    trustedOrigins: [...new Set([...authConfig.allowedOrigins, 'guallet://'])],
    basePath: '/auth',
    baseURL: authConfig.baseUrl,
    onAPIError: { onError: onAuthApiError },
    disabledPaths: [
      // The JWT plugin is only used to sign OAuth access tokens. Its session
      // JWT endpoint shares the signing key, so it stays disabled.
      ...(authConfig.oauth ? ['/token'] : []),
      // Personal access tokens are managed through the API's own
      // `/personal-tokens` endpoints, never the plugin's.
      ...API_KEY_PLUGIN_PATHS,
      // Works without a session once verification emails are configured. They
      // are only meant for email changes.
      '/send-verification-email',
    ],
    // DATABASE CONFIG
    database: database,
    user: {
      modelName: 'users',
      changeEmail: {
        enabled: true,
        updateEmailWithoutVerification: false,
      },
      fields: {
        id: 'id',
        email: 'email',
        emailVerified: 'email_verified',
        name: 'name',
        image: 'profile_image_url',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
      additionalFields: {
        // Set on sign-up below, then changed through `/users/settings`.
        language: {
          type: 'string',
          required: false,
          input: false,
          returned: false,
        },
      },
    },
    account: {
      modelName: 'auth_accounts',
    },
    // AUTH CONFIG
    secret: authConfig.secret,
    session: {
      modelName: 'session',
      freshAge: 60 * 15,
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 1 day
    },
    // ADVANCED CONFIG
    // The webapp and API are on different domains (cross-origin). The OAuth state
    // cookie must use SameSite=None so browsers allow it to be set and sent
    // during the cross-origin OAuth flow.
    // This should be updated to SameSite=Lax if the webapp and API are ever served from the same domain.
    advanced: {
      useSecureCookies: true,
      cookies: {
        state: {
          attributes: {
            sameSite: 'none',
            secure: true,
          },
        },
        session_token: {
          attributes: {
            sameSite: 'none',
            secure: true,
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // The built-in change-email endpoint checks validity but not freshness.
        if (ctx.path === '/change-email') {
          await freshSessionMiddleware(ctx);
        }
        // Links to confirm an email change are signed, not stored, so they
        // can't be revoked. Refuse those issued before the password changed.
        if (ctx.path === '/verify-email') {
          const change = readEmailChange(ctx.query?.token);
          const account =
            change &&
            (await ctx.context.internalAdapter.findCredentialAccount(
              change.userId,
            ));
          if (account && change.issuedAt <= new Date(account.updatedAt)) {
            // Let the endpoint answer as it does for any other invalid link.
            return { context: { query: { ...ctx.query, token: '' } } };
          }
        }
        if (ctx.path === '/sign-in/social') {
          await addOAuthServerContext({
            acceptLanguage: getAcceptLanguage(ctx),
          });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        const { session, returned } = ctx.context;
        if (
          ctx.path === '/change-email' &&
          session &&
          !(returned instanceof APIError)
        ) {
          // Sent for an address in use too, so it doesn't reveal which are.
          await eventEmitter?.emitAsync('auth.email.change-requested', {
            to: session.user.email,
            userId: session.user.id,
            acceptLanguage: getAcceptLanguage(ctx),
          });
        }
      }),
    },
    emailVerification: {
      expiresIn: 60 * 10,
      sendVerificationEmail: async ({ user, url }, request) => {
        await eventEmitter?.emitAsync('auth.email.verification', {
          to: user.email,
          // The address may be a new one the user has yet to confirm.
          userId: user.id,
          url,
          acceptLanguage: getAcceptLanguage(request),
        });
      },
    },
    // LIFECYCLE HOOKS
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => ({
            data: { ...user, language: await getSignUpLanguage(ctx) },
          }),
          after: async (user) => {
            await eventEmitter?.emitAsync('user.created', {
              userId: user.id,
              email: user.email,
              userName: user.name,
              language: user.language,
            });
          },
        },
      },
    },
    // AUTH METHODS
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }, request) => {
        await eventEmitter?.emitAsync('auth.email.password-reset', {
          to: user.email,
          url,
          userName: user.name,
          acceptLanguage: getAcceptLanguage(request),
        });
      },
    },
    socialProviders: {
      google: {
        enabled: authConfig.socialProviders?.google !== undefined,
        clientId: authConfig.socialProviders?.google?.clientId || '',
        clientSecret: authConfig.socialProviders?.google?.clientSecret || '',
      },
    },
    // PLUGINS
    plugins: [
      expo(),
      emailOTP({
        // OTP will expire after 5 minutes
        expiresIn: 60 * 5,
        sendVerificationOTP: async ({ email, otp, type }, ctx) => {
          await eventEmitter?.emitAsync('auth.email.otp', {
            to: email,
            otp,
            type,
            acceptLanguage: getAcceptLanguage(ctx),
          });
        },
      }),
      magicLink({
        // Magic link will expire after 10 minutes
        expiresIn: 60 * 10,
        sendMagicLink: async ({ email, url }, ctx) => {
          await eventEmitter?.emitAsync('auth.email.magic-link', {
            to: email,
            url,
            acceptLanguage: getAcceptLanguage(ctx),
          });
        },
      }),
      createPersonalTokenPlugin(),
      ...(authConfig.oauth ? createOAuthProviderPlugins(authConfig.oauth) : []),
    ],
  });
};

/**
 * OAuth 2.1 authorization server. It issues access tokens for up to two
 * protected resources, each with its own scope allowlist:
 *
 * - the MCP app (read-only), whose clients may register themselves through a
 *   Client ID Metadata Document or anonymous dynamic registration;
 * - this API, for external apps. Only clients explicitly linked to it (in
 *   `oauthClientResource`) can obtain its tokens, so self-registered MCP
 *   clients never can.
 *
 * Tokens are JWTs verified against `/auth/jwks`: by the MCP app, by
 * `McpInternalGuard`, and by `ApiAuthGuard` for this API. Login and consent
 * happen in the webapp.
 */
const createOAuthProviderPlugins = (config: OAuthProviderConfig) => {
  const resources: OAuthResourceInput[] = [];
  if (config.mcpResourceUrl) {
    resources.push({
      identifier: config.mcpResourceUrl,
      name: 'Guallet MCP',
      allowedScopes: [...MCP_OAUTH_SCOPES],
    });
  }
  if (config.apiResourceUrl) {
    resources.push({
      identifier: config.apiResourceUrl,
      name: 'Guallet API',
      allowedScopes: [...API_TOKEN_SCOPES],
      accessTokenTtl: API_ACCESS_TOKEN_TTL_SECONDS,
    });
  }

  const options = {
    loginPage: `${config.webappUrl}/oauth/authorize`,
    consentPage: `${config.webappUrl}/oauth/consent`,
    scopes: [
      ...new Set<Scope>([
        ...(config.mcpResourceUrl ? MCP_OAUTH_SCOPES : []),
        ...(config.apiResourceUrl ? API_TOKEN_SCOPES : []),
      ]),
    ],
    resources,
    // The configuration is the source of truth for these resources, so
    // scope allowlists and lifetimes changed here reach existing rows.
    resourceSeedMode: 'merge',
    // A client gets tokens only for the resources it is linked to.
    enforcePerClientResources: true,
    // Strict refresh-token rotation: a replayed token revokes the family.
    refreshTokenReuseInterval: 0,
    // Browsers only read client details (the consent page does). Developer
    // apps are written by the API's own endpoints, which mark their calls.
    clientPrivileges: oauthClientPrivileges,
    resourcePrivileges: oauthResourcePrivileges,
  } satisfies Partial<OAuthOptions<Scope[]>>;

  if (!config.mcpResourceUrl) {
    return [
      userInfoConsentPlugin(),
      jwt({ disableSettingJwtHeader: true }),
      oauthProvider({ ...options, allowDynamicClientRegistration: false }),
    ];
  }

  return [
    userInfoConsentPlugin(),
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      ...options,
      resource: config.mcpResourceUrl,
      // MCP clients that still need DCR (no CIMD support) may register
      // anonymously, but only ever receive the read-only scope set and are
      // only linked to the MCP resource.
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: 'infer',
      clientRegistrationDefaultScopes: [
        'openid',
        'profile',
        'offline_access',
        MCP_READ_SCOPE,
      ],
    }),
    cimd({
      fetchClientMetadataResource,
      metadataProfile: 'mcp-2026-07-28',
    }),
  ];
};

/**
 * Personal access tokens, stored hashed in `apikey`. The plugin creates and
 * verifies them; `PersonalTokensService` manages them and `ApiAuthGuard`
 * checks their scopes. It never turns a key into a session: that would pass
 * every session-only endpoint with full access.
 */
const createPersonalTokenPlugin = () =>
  apiKey({
    defaultPrefix: PERSONAL_TOKEN_PREFIX,
    defaultKeyLength: PERSONAL_TOKEN_LENGTH,
    requireName: true,
    maximumNameLength: PERSONAL_TOKEN_MAX_NAME_LENGTH,
    startingCharactersConfig: {
      shouldStore: true,
      charactersLength: PERSONAL_TOKEN_VISIBLE_START,
    },
    keyExpiration: {
      minExpiresIn: Math.min(...PERSONAL_TOKEN_EXPIRY_DAYS),
      maxExpiresIn: Math.max(...PERSONAL_TOKEN_EXPIRY_DAYS),
    },
    // The plugin's window restarts only after a full window without requests,
    // so a slow but steady script would be cut off. `PersonalTokenVerifier`
    // applies the limit instead. The plugin still records `lastRequest`.
    rateLimit: { enabled: false },
    enableMetadata: false,
    enableSessionForAPIKeys: false,
  });

/**
 * Reads an email change from a confirmation token, or `undefined` for other
 * tokens. It doesn't check the signature: the endpoint does.
 */
function readEmailChange(token: unknown) {
  try {
    const { iat, updateTo, userId } = decodeJwt(token as string);
    if (updateTo && typeof userId === 'string') {
      // Whole seconds, rounded down.
      return { userId, issuedAt: new Date((iat ?? 0) * 1000) };
    }
  } catch {
    // Malformed: the endpoint rejects it.
  }
  return undefined;
}
