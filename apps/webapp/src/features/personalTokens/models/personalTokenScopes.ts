import type { PersonalTokenScope } from '@guallet/api-client';

/** Access a token has to one resource. */
export type ResourceAccess = 'none' | 'read' | 'write';

/** Resources a token can be granted, in the order the form shows them. */
export const PERSONAL_TOKEN_RESOURCES = [
  'accounts',
  'institutions',
  'transactions',
  'categories',
  'budgets',
  'properties',
  'reports',
] as const;

export type PersonalTokenResource = (typeof PERSONAL_TOKEN_RESOURCES)[number];

/** Resources that only have a read scope. */
export const READ_ONLY_RESOURCES: readonly PersonalTokenResource[] = [
  'reports',
];

export type ResourceAccessMap = Record<PersonalTokenResource, ResourceAccess>;

export const NO_RESOURCE_ACCESS: ResourceAccessMap = {
  accounts: 'none',
  institutions: 'none',
  transactions: 'none',
  categories: 'none',
  budgets: 'none',
  properties: 'none',
  reports: 'none',
};

export interface ProfileAccess {
  profile: boolean;
  email: boolean;
}

/**
 * The only endpoint that returns the email also returns the profile and needs
 * both scopes, so a token cannot use `email` alone: without `profile`, the
 * email choice is off.
 */
export function normalizeProfileAccess(access: ProfileAccess): ProfileAccess {
  return { profile: access.profile, email: access.profile && access.email };
}

/**
 * Turns the form's choices into scopes. Read and write is granted as both
 * scopes, so a token that may change data can also read it.
 */
export function toPersonalTokenScopes(
  access: ResourceAccessMap,
  extras: ProfileAccess,
): PersonalTokenScope[] {
  const scopes: PersonalTokenScope[] = [];
  for (const resource of PERSONAL_TOKEN_RESOURCES) {
    if (access[resource] === 'none') continue;
    scopes.push(`${resource}:read` as PersonalTokenScope);
    if (access[resource] === 'write') {
      scopes.push(`${resource}:write` as PersonalTokenScope);
    }
  }
  const { profile, email } = normalizeProfileAccess(extras);
  if (profile) scopes.push('profile');
  if (email) scopes.push('email');
  return scopes;
}

export interface TokenAccessSummary extends ProfileAccess {
  resources: {
    resource: PersonalTokenResource;
    /** `writeOnly` is only possible for tokens created through the API. */
    access: 'read' | 'write' | 'writeOnly';
  }[];
}

/** The reverse of `toPersonalTokenScopes`, to show what a token may do. */
export function summarizeTokenAccess(
  scopes: PersonalTokenScope[],
): TokenAccessSummary {
  const held = new Set<string>(scopes);
  const resources: TokenAccessSummary['resources'] = [];
  for (const resource of PERSONAL_TOKEN_RESOURCES) {
    const read = held.has(`${resource}:read`);
    if (held.has(`${resource}:write`)) {
      resources.push({ resource, access: read ? 'write' : 'writeOnly' });
    } else if (read) {
      resources.push({ resource, access: 'read' });
    }
  }
  return {
    resources,
    profile: held.has('profile'),
    email: held.has('email'),
  };
}
