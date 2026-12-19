import { betterAuth } from 'better-auth';
import { Pool } from 'pg';
import { AuthConfig, DatabaseConfig } from 'src/configuration';
import { emailOTP, jwt, magicLink } from 'better-auth/plugins';
import { expo } from '@better-auth/expo';
import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { mcp } from '@better-auth/mcp';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { McpConfig } from 'src/configuration';
import { MCP_OAUTH_SCOPES, MCP_READ_SCOPE } from './mcp-oauth';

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
    // The JWT plugin is only used to sign MCP access tokens. Its session JWT
    // endpoint shares the signing key, so it stays disabled.
    disabledPaths: authConfig.mcp ? ['/token'] : [],
    // DATABASE CONFIG
    database: database,
    user: {
      modelName: 'users',
      fields: {
        id: 'id',
        email: 'email',
        emailVerified: 'email_verified',
        name: 'name',
        image: 'profile_image_url',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    account: {
      modelName: 'auth_accounts',
    },
    // AUTH CONFIG
    secret: authConfig.secret,
    session: {
      modelName: 'session',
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
    // LIFECYCLE HOOKS
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await eventEmitter?.emitAsync('user.created', {
              userId: user.id,
              email: user.email,
              userName: user.name,
            });
          },
        },
      },
    },
    // AUTH METHODS
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      sendResetPassword: async ({ user, url }) => {
        await eventEmitter?.emitAsync('auth.email.password-reset', {
          to: user.email,
          url,
          userName: user.name,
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
        sendVerificationOTP: async ({ email, otp, type }) => {
          await eventEmitter?.emitAsync('auth.email.otp', {
            to: email,
            otp,
            type,
          });
        },
      }),
      magicLink({
        // Magic link will expire after 10 minutes
        expiresIn: 60 * 10,
        sendMagicLink: async ({ email, url }) => {
          await eventEmitter?.emitAsync('auth.email.magic-link', {
            to: email,
            url,
          });
        },
      }),
      ...(authConfig.mcp ? createMcpPlugins(authConfig.mcp) : []),
    ],
  });
};

/**
 * OAuth 2.1 authorization server for the separate MCP app. Tokens are
 * audience-bound to the MCP resource and verified there against `/auth/jwks`.
 * Login and consent happen in the webapp.
 */
const createMcpPlugins = (mcpConfig: McpConfig) => [
  jwt({ disableSettingJwtHeader: true }),
  mcp({
    resource: mcpConfig.resourceUrl,
    loginPage: `${mcpConfig.webappUrl}/oauth/authorize`,
    consentPage: `${mcpConfig.webappUrl}/oauth/consent`,
    scopes: [...MCP_OAUTH_SCOPES],
    // MCP clients that still need DCR (no CIMD support) may register
    // anonymously, but only ever receive the read-only scope set.
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    clientRegistrationDefaultApplicationType: 'infer',
    clientRegistrationDefaultScopes: [
      'openid',
      'profile',
      'offline_access',
      MCP_READ_SCOPE,
    ],
    // Strict refresh-token rotation: a replayed token revokes the family.
    refreshTokenReuseInterval: 0,
    // Users never manage OAuth clients directly; they only see client
    // details on the consent page.
    clientPrivileges: ({ action }) => action === 'read',
  }),
  cimd({
    fetchClientMetadataResource,
    metadataProfile: 'mcp-2026-07-28',
  }),
];
