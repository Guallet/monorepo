/**
 * OAuth scopes for external apps that call this API directly. Each one is a
 * `resource:read` or `resource:write` pair; `write` does not imply `read`.
 *
 * Endpoints opt in with `@ApiScopes(...)`. An endpoint without it never
 * accepts an access token, whatever scopes the token holds.
 */
export const API_SCOPE_DESCRIPTIONS = {
  'accounts:read': 'Read your accounts and their balances',
  'accounts:write': 'Create, change and delete your accounts',
  'institutions:read': 'Read your institutions',
  'institutions:write': 'Create, change and delete your institutions',
  'transactions:read': 'Read your transactions',
  'transactions:write': 'Create, change and delete your transactions',
  'categories:read': 'Read your categories and categorisation rules',
  'categories:write':
    'Create, change and delete your categories and categorisation rules',
  'budgets:read': 'Read your budgets, saving goals and regular payments',
  'budgets:write':
    'Create, change and delete your budgets, saving goals and regular payments',
  'properties:read':
    'Read your properties, with their addresses, notes and values',
  'properties:write': 'Create, change and delete your properties',
  'reports:read': 'Read reports about your finances',
} as const;

export type ApiResourceScope = keyof typeof API_SCOPE_DESCRIPTIONS;

export const API_RESOURCE_SCOPES = Object.keys(
  API_SCOPE_DESCRIPTIONS,
) as ApiResourceScope[];

/** OpenID Connect scopes that API tokens may also carry. */
export const OIDC_SCOPES = [
  'openid',
  'profile',
  'email',
  'offline_access',
] as const;

/** Scopes an endpoint can require with `@ApiScopes(...)`. */
export type ApiScope = ApiResourceScope | 'profile' | 'email';

/** Every scope an endpoint can require, which a personal token can hold. */
export const API_SCOPES: readonly ApiScope[] = [
  ...API_RESOURCE_SCOPES,
  'profile',
  'email',
];

/** Every scope an access token for the API resource may carry. */
export const API_TOKEN_SCOPES: readonly string[] = [
  ...OIDC_SCOPES,
  ...API_RESOURCE_SCOPES,
];

/** Lifetime of access tokens for the API resource: 15 minutes. */
export const API_ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
