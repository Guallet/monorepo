import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import type { ApiKey } from 'src/auth/entities/api-key.entity';
import type { DataSource, Repository } from 'typeorm';
import { PersonalTokensService } from './personal-tokens.service';

const ROW = {
  id: 'key-1',
  name: 'Sync script',
  start: 'gua_pat_AbCd',
  permissions: '{"guallet":["transactions:read"]}',
  createdAt: new Date('2026-12-01T00:00:00Z'),
  expiresAt: new Date('2027-01-01T00:00:00Z'),
  lastRequest: null,
};

describe('PersonalTokensService', () => {
  let find: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;
  let count: number;
  let createApiKey: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    find = vi.fn(async () => [ROW]);
    remove = vi.fn(async () => ({ affected: 1 }));
    count = 0;
    createApiKey = vi.fn(async () => ({ ...ROW, key: 'gua_pat_secret' }));
  });

  const createService = () =>
    new PersonalTokensService(
      { instance: { api: { createApiKey } } } as unknown as AuthService,
      {
        transaction: (work: (manager: unknown) => Promise<unknown>) =>
          work({
            query: async () => [{ locked: true }],
            getRepository: () => ({ countBy: async () => count }),
          }),
      } as unknown as DataSource,
      { find, delete: remove } as unknown as Repository<ApiKey>,
    );

  it('lists only the user’s tokens', async () => {
    await expect(createService().findAll('user-1')).resolves.toEqual([
      {
        id: 'key-1',
        name: 'Sync script',
        start: 'gua_pat_AbCd',
        scopes: ['transactions:read'],
        createdAt: ROW.createdAt,
        expiresAt: ROW.expiresAt,
        lastUsedAt: null,
      },
    ]);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { referenceId: 'user-1' } }),
    );
  });

  it('creates a token with its scopes and expiry, owned by the user', async () => {
    const result = await createService().create('user-1', {
      name: 'Sync script',
      scopes: ['transactions:read'],
      expiresInDays: 30,
    });

    expect(createApiKey).toHaveBeenCalledWith({
      body: {
        userId: 'user-1',
        name: 'Sync script',
        expiresIn: 30 * 86400,
        permissions: { guallet: ['transactions:read'] },
      },
    });
    expect(result.token).toBe('gua_pat_secret');
    expect(result.record).toEqual({
      id: 'key-1',
      name: 'Sync script',
      start: 'gua_pat_AbCd',
      scopes: ['transactions:read'],
      createdAt: ROW.createdAt,
      expiresAt: ROW.expiresAt,
      lastUsedAt: null,
    });
  });

  it('refuses a new token once the user has the maximum', async () => {
    count = 20;

    await expect(
      createService().create('user-1', {
        name: 'One more',
        scopes: ['accounts:read'],
        expiresInDays: 7,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(createApiKey).not.toHaveBeenCalled();
  });

  it('revokes only the user’s own token', async () => {
    await createService().revoke('user-1', 'key-1');

    expect(remove).toHaveBeenCalledWith({
      id: 'key-1',
      referenceId: 'user-1',
    });
  });

  it('answers not found for someone else’s or a missing token', async () => {
    remove.mockResolvedValue({ affected: 0 });

    await expect(createService().revoke('user-1', 'key-2')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('reads no scopes from malformed permissions', async () => {
    find.mockResolvedValue([{ ...ROW, permissions: 'not json' }]);

    const [token] = await createService().findAll('user-1');
    expect(token.scopes).toEqual([]);
  });
});
