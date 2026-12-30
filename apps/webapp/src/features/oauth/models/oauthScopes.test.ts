import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { describeOAuthScope, groupOAuthScopes } from './oauthScopes';

const t = ((_key: string, fallback: string) =>
  fallback) as unknown as TFunction;

const API_SCOPES = [
  'accounts:read',
  'accounts:write',
  'institutions:read',
  'institutions:write',
  'transactions:read',
  'transactions:write',
  'categories:read',
  'categories:write',
  'budgets:read',
  'budgets:write',
  'properties:read',
  'properties:write',
  'reports:read',
];

describe('describeOAuthScope', () => {
  it('describes every API scope in plain words', () => {
    for (const scope of API_SCOPES) {
      expect(describeOAuthScope(scope, t)).not.toBe(scope);
    }
  });

  it('shows an unknown scope as it is', () => {
    expect(describeOAuthScope('unknown:scope', t)).toBe('unknown:scope');
  });
});

describe('groupOAuthScopes', () => {
  it('separates scopes that change data, keeping their order', () => {
    expect(
      groupOAuthScopes([
        'openid',
        'accounts:write',
        'accounts:read',
        'transactions:write',
      ]),
    ).toEqual({
      write: ['accounts:write', 'transactions:write'],
      read: ['openid', 'accounts:read'],
    });
  });
});
