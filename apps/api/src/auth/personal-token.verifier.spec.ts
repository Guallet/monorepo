import { ServiceUnavailableException } from '@nestjs/common';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import type { User } from 'src/features/users/entities/user.entity';
import type { DataSource, Repository } from 'typeorm';
import type { ApiKey } from './entities/api-key.entity';
import { PersonalTokenVerifier } from './personal-token.verifier';

const LIVE_KEY = { id: 'key-1', enabled: true, expiresAt: null };

describe('PersonalTokenVerifier', () => {
  let verifyApiKey: ReturnType<typeof vi.fn>;
  let query: ReturnType<typeof vi.fn>;
  let findKey: ReturnType<typeof vi.fn>;
  let findUser: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    verifyApiKey = vi.fn(async () => ({
      valid: true,
      error: null,
      key: {
        id: 'key-1',
        referenceId: 'user-1',
        permissions: { guallet: ['transactions:read', 'accounts:read'] },
      },
    }));
    query = vi.fn(async () => [{ requestCount: 1, windowEndsIn: 60 }]);
    findKey = vi.fn(async () => LIVE_KEY);
    findUser = vi.fn(async () => ({ email: 'user@example.com' }));
  });

  const createVerifier = () =>
    new PersonalTokenVerifier(
      { instance: { api: { verifyApiKey } } } as unknown as AuthService,
      { query } as unknown as DataSource,
      { findOne: findKey } as unknown as Repository<ApiKey>,
      { findOne: findUser } as unknown as Repository<User>,
    );

  it('returns the owner and scopes of a valid token', async () => {
    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'valid',
      keyId: 'key-1',
      userId: 'user-1',
      email: 'user@example.com',
      scopes: ['transactions:read', 'accounts:read'],
    });
    expect(verifyApiKey).toHaveBeenCalledWith({ body: { key: 'gua_pat_x' } });
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      'key-1',
      60_000,
      120,
    ]);
  });

  it('grants no scopes to a key without permissions', async () => {
    verifyApiKey.mockResolvedValue({
      valid: true,
      error: null,
      key: { id: 'key-1', referenceId: 'user-1', permissions: null },
    });

    await expect(createVerifier().verify('gua_pat_x')).resolves.toMatchObject({
      status: 'valid',
      scopes: [],
    });
  });

  it.each([
    ['unknown', null],
    ['disabled', { ...LIVE_KEY, enabled: false }],
    ['expired', { ...LIVE_KEY, expiresAt: new Date(0) }],
  ])('refuses an %s token without asking the plugin', async (_name, key) => {
    findKey.mockResolvedValue(key);

    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'invalid',
    });
    expect(verifyApiKey).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it('refuses a token revoked while the plugin verifies it', async () => {
    findKey.mockResolvedValueOnce(LIVE_KEY).mockResolvedValueOnce(null);
    verifyApiKey.mockResolvedValue({ valid: false, key: null });

    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'invalid',
    });
  });

  it('answers 503 when the plugin fails to verify a live token', async () => {
    verifyApiKey.mockResolvedValue({
      valid: false,
      error: { code: 'INVALID_API_KEY' },
      key: null,
    });

    await expect(createVerifier().verify('gua_pat_x')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('accepts the last request of the window and refuses the next one', async () => {
    query.mockResolvedValueOnce([{ requestCount: 120, windowEndsIn: 5 }]);
    await expect(createVerifier().verify('gua_pat_x')).resolves.toMatchObject({
      status: 'valid',
    });

    query.mockResolvedValueOnce([{ requestCount: 121, windowEndsIn: 5 }]);
    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'rate_limited',
      retryAfterSeconds: 5,
    });
  });

  it('refuses a key whose user no longer exists', async () => {
    findUser.mockResolvedValue(null);

    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'invalid',
    });
  });
});
