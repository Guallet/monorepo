import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import { OAuthAppUsage } from 'src/auth/entities/oauth-app-usage.entity';
import { OAuthConsent } from 'src/auth/entities/oauth-consent.entity';
import {
  OAuthAccessToken,
  OAuthRefreshToken,
} from 'src/auth/entities/oauth-token.entities';
import type { AppConfig } from 'src/configuration';
import { ConnectedAppsService } from './connected-apps.service';

const API = 'https://api.example.test';
const MCP = 'https://mcp.example.test/mcp';

const CLIENT = {
  clientId: 'client-1',
  name: 'Budget sync',
  uri: 'https://app.example.test',
  policy: '',
  tos: null,
  redirectUris: [
    'https://app.example.test/callback',
    'https://app.example.test/other',
    'com.example.app:/callback',
  ],
  userId: 'owner-1',
  user: { id: 'owner-1', name: 'Ada' },
};

const consentWith = (overrides: Record<string, unknown> = {}) => ({
  clientId: 'client-1',
  scopes: ['openid', 'accounts:read'],
  resources: [API],
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-02T00:00:00Z'),
  client: CLIENT,
  ...overrides,
});

/** The queries themselves run in `test/connected-apps.e2e-spec.ts`. */
describe('ConnectedAppsService', () => {
  let builder: Record<string, ReturnType<typeof vi.fn>>;
  let findBy: ReturnType<typeof vi.fn>;
  let usage: { clientId: string; lastUsedAt: Date }[];
  let deleted: unknown[][];
  let affected: number;

  beforeEach(() => {
    builder = {
      getMany: vi.fn(async () => []),
      getOne: vi.fn(async () => CLIENT),
    };
    for (const method of [
      'innerJoinAndSelect',
      'leftJoin',
      'addSelect',
      'where',
      'andWhere',
      'orderBy',
    ]) {
      builder[method] = vi.fn(() => builder);
    }
    findBy = vi.fn(async () => []);
    usage = [];
    deleted = [];
    affected = 1;
  });

  const createService = () => {
    const manager = {
      getRepository: (entity: unknown) => ({
        createQueryBuilder: () => builder,
        findBy: entity === OAuthAppUsage ? async () => usage : findBy,
        delete: async (criteria: unknown) => {
          deleted.push([entity, criteria]);
          return { affected };
        },
      }),
    };
    return new ConnectedAppsService(
      {
        ...manager,
        transaction: async (run: (tx: unknown) => Promise<void>) =>
          run(manager),
      } as unknown as DataSource,
      {
        get: () => ({
          oauth: {
            webappUrl: 'https://web.example.test',
            apiResourceUrl: API,
            mcpResourceUrl: MCP,
          },
        }),
      } as unknown as ConfigService<AppConfig>,
    );
  };

  it('lists one entry per app, merging its consents', async () => {
    builder.getMany.mockResolvedValue([
      consentWith(),
      consentWith({
        scopes: ['openid', 'guallet:read'],
        resources: [MCP, 'https://unknown.example.test'],
        createdAt: new Date('2026-11-01T00:00:00Z'),
        updatedAt: new Date('2026-12-05T00:00:00Z'),
      }),
      consentWith({
        clientId: 'client-2',
        client: { ...CLIENT, clientId: 'client-2', userId: null, user: null },
      }),
    ]);

    usage = [
      { clientId: 'client-1', lastUsedAt: new Date('2026-12-20T10:00:00Z') },
      // From before the user connected the app again.
      { clientId: 'client-2', lastUsedAt: new Date('2026-11-30T10:00:00Z') },
    ];

    await expect(createService().findAll('user-1')).resolves.toEqual([
      {
        clientId: 'client-1',
        name: 'Budget sync',
        homepageUrl: 'https://app.example.test',
        redirectHosts: ['app.example.test', 'com.example.app:/callback'],
        createdBy: 'Ada',
        scopes: ['openid', 'accounts:read', 'guallet:read'],
        resources: ['api', 'mcp'],
        grantedAt: new Date('2026-11-01T00:00:00Z'),
        updatedAt: new Date('2026-12-05T00:00:00Z'),
        lastUsedAt: new Date('2026-12-20T10:00:00Z'),
      },
      expect.objectContaining({
        clientId: 'client-2',
        createdBy: null,
        lastUsedAt: null,
      }),
    ]);
    expect(findBy).not.toHaveBeenCalled();
  });

  it('uses the client’s own resources when the consent names none', async () => {
    builder.getMany.mockResolvedValue([consentWith({ resources: null })]);
    findBy.mockResolvedValue([{ clientId: 'client-1', resourceId: API }]);

    await expect(createService().findAll('user-1')).resolves.toEqual([
      expect.objectContaining({ resources: ['api'] }),
    ]);
  });

  it('deletes the user’s consents, tokens and usage for the app', async () => {
    await createService().revoke('user-1', 'client-1');

    const app = { userId: 'user-1', clientId: 'client-1' };
    expect(deleted).toEqual([
      [OAuthConsent, app],
      [OAuthAccessToken, app],
      [OAuthRefreshToken, app],
      [OAuthAppUsage, app],
    ]);
  });

  it('answers 404 when the user never connected the app', async () => {
    affected = 0;

    await expect(
      createService().revoke('user-1', 'client-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleted).toHaveLength(1);
  });

  it('describes a user-registered app with its creator', async () => {
    await expect(createService().findAppInfo('client-1')).resolves.toEqual({
      clientId: 'client-1',
      name: 'Budget sync',
      homepageUrl: 'https://app.example.test',
      privacyPolicyUrl: null,
      termsUrl: null,
      createdBy: 'Ada',
      userRegistered: true,
    });
  });

  it('describes a self-registered app without a creator', async () => {
    builder.getOne.mockResolvedValue({ ...CLIENT, userId: null, user: null });

    await expect(createService().findAppInfo('client-1')).resolves.toEqual(
      expect.objectContaining({ createdBy: null, userRegistered: false }),
    );
  });

  it('answers 404 for an unknown or disabled app', async () => {
    builder.getOne.mockResolvedValue(null);

    await expect(createService().findAppInfo('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
