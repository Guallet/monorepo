import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DataSource, EntityManager } from 'typeorm';
import type { AppConfig } from 'src/configuration';
import { ConnectedAppsService } from './connected-apps.service';

const API = 'https://api.example.test';
const MCP = 'https://mcp.example.test/mcp';

const consentRow = (overrides: Record<string, unknown> = {}) => ({
  clientId: 'client-1',
  scopes: ['openid', 'accounts:read'],
  resources: [API],
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-02T00:00:00Z'),
  name: 'Budget sync',
  uri: 'https://app.example.test',
  redirectUris: [
    'https://app.example.test/callback',
    'https://app.example.test/other',
    'com.example.app:/callback',
  ],
  ownerName: 'Ada',
  lastUsedAt: new Date('2026-12-20T10:00:00Z'),
  ...overrides,
});

describe('ConnectedAppsService', () => {
  let query: ReturnType<typeof vi.fn>;
  let managerQuery: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    query = vi.fn();
    managerQuery = vi.fn();
  });

  const createService = () =>
    new ConnectedAppsService(
      {
        query,
        transaction: async (run: (manager: EntityManager) => Promise<void>) =>
          run({ query: managerQuery } as unknown as EntityManager),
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

  it('lists one entry per app, merging its consents', async () => {
    query.mockResolvedValue([
      consentRow(),
      consentRow({
        scopes: ['openid', 'guallet:read'],
        resources: [MCP, 'https://unknown.example.test'],
        createdAt: new Date('2026-11-01T00:00:00Z'),
        updatedAt: new Date('2026-12-05T00:00:00Z'),
      }),
      consentRow({
        clientId: 'client-2',
        name: 'Claude',
        ownerName: null,
        lastUsedAt: null,
      }),
    ]);

    const apps = await createService().findAll('user-1');

    expect(apps).toEqual([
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
    expect(query.mock.calls[0][0]).toContain('LEFT JOIN "oauth_app_usage"');
    expect(query.mock.calls[0][1]).toEqual(['user-1']);
    expect(query.mock.calls[0][0]).toContain('WHERE c."userId" = $1');
  });

  it('revokes the user’s consents, tokens and usage for the app', async () => {
    managerQuery.mockResolvedValueOnce([[], 2]).mockResolvedValue([[], 0]);

    await createService().revoke('user-1', 'client-1');

    expect(managerQuery).toHaveBeenCalledTimes(4);
    const [deleteSql, deleteParams] = managerQuery.mock.calls[0] as [
      string,
      unknown[],
    ];
    expect(deleteSql).toContain('DELETE FROM "oauthConsent"');
    expect(deleteParams).toEqual(['user-1', 'client-1']);
    expect(managerQuery.mock.calls[1][0]).toContain('"oauthRefreshToken"');
    expect(managerQuery.mock.calls[2][0]).toContain('"oauthAccessToken"');
    expect(managerQuery.mock.calls[3][0]).toContain(
      'DELETE FROM "oauth_app_usage"',
    );
    for (const call of managerQuery.mock.calls) {
      expect(call[1]).toEqual(['user-1', 'client-1']);
    }
  });

  it('answers 404 when the user never connected the app', async () => {
    managerQuery.mockResolvedValueOnce([[], 0]);

    await expect(
      createService().revoke('user-1', 'client-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(managerQuery).toHaveBeenCalledTimes(1);
  });

  it('describes a user-registered app with its creator', async () => {
    query.mockResolvedValue([
      {
        clientId: 'client-1',
        name: 'Budget sync',
        uri: 'https://app.example.test',
        policy: '',
        tos: null,
        userId: 'owner-1',
        ownerName: 'Ada',
      },
    ]);

    await expect(createService().findAppInfo('client-1')).resolves.toEqual({
      clientId: 'client-1',
      name: 'Budget sync',
      homepageUrl: 'https://app.example.test',
      privacyPolicyUrl: null,
      termsUrl: null,
      createdBy: 'Ada',
      userRegistered: true,
    });
    expect(query.mock.calls[0][0]).toContain('"disabled" IS NOT TRUE');
  });

  it('describes a self-registered app without a creator', async () => {
    query.mockResolvedValue([
      {
        clientId: 'client-2',
        name: 'Claude',
        uri: null,
        policy: null,
        tos: null,
        userId: null,
        ownerName: null,
      },
    ]);

    await expect(createService().findAppInfo('client-2')).resolves.toEqual(
      expect.objectContaining({ createdBy: null, userRegistered: false }),
    );
  });

  it('answers 404 for an unknown or disabled app', async () => {
    query.mockResolvedValue([]);

    await expect(createService().findAppInfo('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
