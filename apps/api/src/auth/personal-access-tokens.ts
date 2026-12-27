/**
 * Personal access tokens (PATs): API keys a user creates for their own
 * scripts. They are stored and verified by Better Auth's `api-key` plugin,
 * carry the same scopes as OAuth tokens, and are only accepted by
 * `ApiAuthGuard` on endpoints marked `@ApiScopes(...)`.
 */

/**
 * Every token starts with this, so `ApiAuthGuard` can tell it from an OAuth
 * JWT and secret scanners can recognise a leaked one.
 */
export const PERSONAL_TOKEN_PREFIX = 'gua_pat_';

/** Random characters after the prefix. */
export const PERSONAL_TOKEN_LENGTH = 48;

/**
 * Characters stored in clear (prefix included) so users can tell their
 * tokens apart. The rest is only stored hashed.
 */
export const PERSONAL_TOKEN_VISIBLE_START = PERSONAL_TOKEN_PREFIX.length + 4;

/**
 * Key of the plugin's `permissions` record that holds a token's scopes:
 * `{ guallet: ['transactions:read', …] }`.
 */
export const PERSONAL_TOKEN_PERMISSION_KEY = 'guallet';

/** Lifetimes a user can choose, in days. Every token expires. */
export const PERSONAL_TOKEN_EXPIRY_DAYS = [7, 30, 90, 365] as const;
export type PersonalTokenExpiryDays =
  (typeof PERSONAL_TOKEN_EXPIRY_DAYS)[number];

/** Most tokens a user may hold at once. */
export const MAX_PERSONAL_TOKENS_PER_USER = 20;

export const PERSONAL_TOKEN_MAX_NAME_LENGTH = 64;

/**
 * Per-token rate limit: requests per fixed window. A window starts with the
 * first request after the previous one ended.
 */
export const PERSONAL_TOKEN_RATE_LIMIT = {
  timeWindowMs: 60_000,
  maxRequests: 120,
} as const;

/**
 * The plugin's own HTTP endpoints. Tokens are managed only through the API's
 * `/personal-tokens` endpoints, which validate scopes and limits.
 */
export const API_KEY_PLUGIN_PATHS = [
  '/api-key/create',
  '/api-key/get',
  '/api-key/list',
  '/api-key/update',
  '/api-key/delete',
];

export const isPersonalToken = (token: string): boolean =>
  token.startsWith(PERSONAL_TOKEN_PREFIX);
