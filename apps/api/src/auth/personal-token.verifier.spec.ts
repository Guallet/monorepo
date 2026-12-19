import type { AuthService } from '@thallesp/nestjs-better-auth';
import type { DataSource } from 'typeorm';
import { PersonalTokenVerifier } from './personal-token.verifier';

describe('PersonalTokenVerifier', () => {
  let verifyApiKey: ReturnType<typeof vi.fn>;
  let query: ReturnType<typeof vi.fn>;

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
    query = vi.fn(async () => [{ email: 'user@example.com' }]);
  });

  const createVerifier = () =>
    new PersonalTokenVerifier(
      { instance: { api: { verifyApiKey } } } as unknown as AuthService,
      { query } as unknown as DataSource,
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
    expect(query).toHaveBeenCalledWith(expect.any(String), ['user-1']);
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

  it.each(['KEY_EXPIRED', 'KEY_DISABLED', 'INVALID_API_KEY'])(
    'refuses a key rejected with %s',
    async (code) => {
      verifyApiKey.mockResolvedValue({
        valid: false,
        error: { code },
        key: null,
      });

      await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
        status: 'invalid',
      });
      expect(query).not.toHaveBeenCalled();
    },
  );

  it('reports the retry delay of a rate-limited key in seconds', async () => {
    verifyApiKey.mockResolvedValue({
      valid: false,
      error: { code: 'RATE_LIMITED', details: { tryAgainIn: 4200 } },
      key: null,
    });

    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'rate_limited',
      retryAfterSeconds: 5,
    });
  });

  it('refuses a key whose user no longer exists', async () => {
    query.mockResolvedValue([]);

    await expect(createVerifier().verify('gua_pat_x')).resolves.toEqual({
      status: 'invalid',
    });
  });
});
