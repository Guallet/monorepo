import { describe, expect, it } from 'vitest';
import {
  NO_RESOURCE_ACCESS,
  normalizeProfileAccess,
  summarizeTokenAccess,
  toPersonalTokenScopes,
} from './personalTokenScopes';

const NO_PROFILE = { profile: false, email: false };

describe('toPersonalTokenScopes', () => {
  it('grants read with write', () => {
    expect(
      toPersonalTokenScopes(
        { ...NO_RESOURCE_ACCESS, accounts: 'read', transactions: 'write' },
        NO_PROFILE,
      ),
    ).toEqual(['accounts:read', 'transactions:read', 'transactions:write']);
  });

  it('gives no scopes for an email-only selection, which the form refuses', () => {
    expect(
      toPersonalTokenScopes(NO_RESOURCE_ACCESS, {
        profile: false,
        email: true,
      }),
    ).toEqual([]);
  });

  it('grants the profile alone or together with the email', () => {
    expect(
      toPersonalTokenScopes(NO_RESOURCE_ACCESS, {
        profile: true,
        email: false,
      }),
    ).toEqual(['profile']);
    expect(
      toPersonalTokenScopes(NO_RESOURCE_ACCESS, { profile: true, email: true }),
    ).toEqual(['profile', 'email']);
  });
});

describe('normalizeProfileAccess', () => {
  it('clears the email when the profile is cleared', () => {
    expect(normalizeProfileAccess({ profile: false, email: true })).toEqual(
      NO_PROFILE,
    );
  });
});

describe('summarizeTokenAccess', () => {
  it('tells read, read and write, and write only apart', () => {
    expect(
      summarizeTokenAccess([
        'accounts:read',
        'budgets:write',
        'budgets:read',
        'transactions:write',
        'profile',
      ]),
    ).toEqual({
      resources: [
        { resource: 'accounts', access: 'read' },
        { resource: 'transactions', access: 'writeOnly' },
        { resource: 'budgets', access: 'write' },
      ],
      profile: true,
      email: false,
    });
  });
});
