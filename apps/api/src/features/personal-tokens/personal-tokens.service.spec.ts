import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import type { DataSource } from 'typeorm';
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
  let query: ReturnType<typeof vi.fn>;
  let managerQuery: ReturnType<typeof vi.fn>;
  let count: number;
  let createApiKey: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    query = vi.fn();
    count = 0;
    managerQuery = vi.fn(async (sql: string) =>
      sql.includes('advisory') ? [{ locked: true }] : [{ count }],
    );
    createApiKey = vi.fn(async () => ({ id: 'key-1', key: 'gua_pat_secret' }));
  });

  const createService = () =>
    new PersonalTokensService(
      { instance: { api: { createApiKey } } } as unknown as AuthService,
      {
        query,
        transaction: (work: (manager: unknown) => Promise<unknown>) =>
          work({ query: managerQuery }),
      } as unknown as DataSource,
    );

  it('lists only the user’s tokens, without secrets', async () => {
    query.mockResolvedValue([ROW]);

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
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('WHERE "referenceId" = $1');
    expect(sql).not.toContain('"key"');
    expect(params).toEqual(['user-1']);
  });

  it('creates a token with its scopes and expiry, owned by the user', async () => {
    query.mockResolvedValueOnce([ROW]);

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
    expect(result.record.id).toBe('key-1');
    expect(query.mock.calls[0][1]).toEqual(['key-1', 'user-1']);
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
    query.mockResolvedValue([[], 1]);

    await createService().revoke('user-1', 'key-1');

    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('"referenceId" = $2');
    expect(params).toEqual(['key-1', 'user-1']);
  });

  it('answers not found for someone else’s or a missing token', async () => {
    query.mockResolvedValue([[], 0]);

    await expect(createService().revoke('user-1', 'key-2')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('reads no scopes from malformed permissions', async () => {
    query.mockResolvedValue([{ ...ROW, permissions: 'not json' }]);

    const [token] = await createService().findAll('user-1');
    expect(token.scopes).toEqual([]);
  });
});
