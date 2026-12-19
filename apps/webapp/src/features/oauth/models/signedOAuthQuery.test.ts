import { describe, expect, it } from 'vitest';
import {
  extractSignedOAuthQuery,
  freshSignInRequirement,
  parseOAuthRequest,
} from './signedOAuthQuery';

const ISSUED_AT = Date.UTC(2026, 11, 19, 12);

function request(params: Record<string, string>) {
  const parsed = parseOAuthRequest(
    new URLSearchParams({
      client_id: 'client',
      ba_iat: String(ISSUED_AT),
      ...params,
    }).toString(),
  );
  if (!parsed) {
    throw new Error('expected a request');
  }
  return parsed;
}

describe('extractSignedOAuthQuery', () => {
  it('keeps only signed parameters', () => {
    const query = extractSignedOAuthQuery(
      '?client_id=a&extra=1&sig=s&ba_param=ba_param&ba_param=client_id',
    );
    expect(new URLSearchParams(query ?? '').has('extra')).toBe(false);
    expect(new URLSearchParams(query ?? '').get('client_id')).toBe('a');
  });

  it('returns null without a signature', () => {
    expect(extractSignedOAuthQuery('?client_id=a')).toBeNull();
  });
});

describe('parseOAuthRequest', () => {
  it('shows the host of a web redirect URI', () => {
    expect(
      request({ redirect_uri: 'https://app.example.com/cb' }).redirectTarget,
    ).toBe('app.example.com');
  });

  it('shows the scheme and path of a native redirect URI without a host', () => {
    expect(
      request({ redirect_uri: 'com.example.app:/oauth/callback' })
        .redirectTarget,
    ).toBe('com.example.app:/oauth/callback');
  });

  it('reads prompt=login among other prompts', () => {
    expect(request({ prompt: 'consent login' }).promptLogin).toBe(true);
    expect(request({ prompt: 'consent' }).promptLogin).toBe(false);
  });
});

describe('freshSignInRequirement', () => {
  it('needs nothing without prompt=login or max_age', () => {
    expect(freshSignInRequirement(request({}), new Date(0))).toBe('none');
  });

  it('asks for a new sign-in when the session predates the request', () => {
    expect(
      freshSignInRequirement(
        request({ prompt: 'login' }),
        new Date(ISSUED_AT - 1),
      ),
    ).toBe('signInAgain');
  });

  it('is satisfied by a session created after the request', () => {
    expect(
      freshSignInRequirement(
        request({ prompt: 'login' }),
        new Date(ISSUED_AT + 1000),
      ),
    ).toBe('satisfied');
  });

  it('accepts a session within max_age', () => {
    const now = ISSUED_AT + 60_000;
    expect(
      freshSignInRequirement(
        request({ max_age: '300' }),
        new Date(ISSUED_AT - 60_000),
        now,
      ),
    ).toBe('none');
  });

  it('asks for a new sign-in when the session exceeds max_age', () => {
    const now = ISSUED_AT + 60_000;
    expect(
      freshSignInRequirement(
        request({ max_age: '30' }),
        new Date(ISSUED_AT - 60_000),
        now,
      ),
    ).toBe('signInAgain');
  });
});
