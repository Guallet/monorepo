import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import type { DataSource } from 'typeorm';
import { API_TOKEN_SCOPES } from 'src/auth/api-scopes';
import { isServerCall } from 'src/auth/oauth-server-calls';
import type { AppConfig } from 'src/configuration';
import {
  DeveloperAppsService,
  MAX_DEVELOPER_APPS_PER_USER,
} from './developer-apps.service';

const API = 'https://api.example.test';
const MCP = 'https://mcp.example.test/mcp';

const CLIENT = {
  clientId: 'client-1',
  name: 'Budget sync',
  tokenEndpointAuthMethod: 'client_secret_basic',
  redirectUris: ['https://app.example.test/callback'],
  uri: 'https://app.example.test',
  policy: '',
  tos: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-02T00:00:00Z'),
};

const RECORD = {
  clientId: 'client-1',
  name: 'Budget sync',
  type: 'confidential',
  redirectUris: ['https://app.example.test/callback'],
  homepageUrl: 'https://app.example.test',
  privacyPolicyUrl: null,
  termsUrl: null,
  createdAt: CLIENT.createdAt,
  updatedAt: CLIENT.updatedAt,
};

const userHeaders = () => new Headers({ cookie: 'session=abc' });

type ApiMock = Record<string, ReturnType<typeof vi.fn>>;

describe('DeveloperAppsService', () => {
  /** The repository's query builder; the conditions run in the DB test. */
  let builder: Record<string, ReturnType<typeof vi.fn>>;
  let api: ApiMock;

  beforeEach(() => {
    builder = {
      getMany: vi.fn(async () => [CLIENT]),
      getOne: vi.fn(async () => CLIENT),
      getCount: vi.fn(async () => 0),
    };
    for (const method of ['innerJoin', 'where', 'andWhere', 'orderBy']) {
      builder[method] = vi.fn(() => builder);
    }
    api = {
      adminCreateOAuthClient: vi.fn(async () => ({
        client_id: 'client-1',
        client_secret: 'secret-1',
      })),
      adminUpdateOAuthClient: vi.fn(async () => ({})),
      adminUnlinkClientResource: vi.fn(async () => ({})),
      rotateClientSecret: vi.fn(async () => ({ client_secret: 'secret-2' })),
      deleteOAuthClient: vi.fn(async () => ({})),
    };
  });

  const createService = (
    oauth: AppConfig['auth']['oauth'] = {
      webappUrl: 'https://web.example.test',
      apiResourceUrl: API,
      mcpResourceUrl: MCP,
    },
  ) => {
    const manager = {
      query: async () => [{ locked: true }],
      getRepository: () => ({ createQueryBuilder: () => builder }),
    };
    return new DeveloperAppsService(
      { instance: { api } } as unknown as AuthService,
      {
        manager,
        transaction: (work: (tx: unknown) => Promise<unknown>) => work(manager),
      } as unknown as DataSource,
      { get: () => ({ oauth }) } as unknown as ConfigService<AppConfig>,
    );
  };

  const headersOf = (mock: ReturnType<typeof vi.fn>) =>
    (mock.mock.calls[0][0] as { headers: Headers }).headers;

  it('lists nothing when the API resource is not configured', async () => {
    const service = createService({ webappUrl: 'https://web.example.test' });

    await expect(service.findAll('user-1')).resolves.toEqual([]);
    expect(service.isEnabled).toBe(false);
    expect(builder.getMany).not.toHaveBeenCalled();
  });

  describe('create', () => {
    const request = {
      name: 'Budget sync',
      type: 'confidential' as const,
      redirectUris: ['https://app.example.test/callback'],
      homepageUrl: 'https://app.example.test',
    };

    it('registers a confidential app for the API only, with PKCE and consent', async () => {
      const result = await createService().create(
        'user-1',
        userHeaders(),
        request,
      );

      expect(api.adminCreateOAuthClient).toHaveBeenCalledWith({
        headers: expect.any(Headers),
        body: {
          client_name: 'Budget sync',
          redirect_uris: ['https://app.example.test/callback'],
          client_uri: 'https://app.example.test',
          token_endpoint_auth_method: 'client_secret_basic',
          application_type: 'web',
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          scope: API_TOKEN_SCOPES.join(' '),
          resources: [API],
          require_pkce: true,
          skip_consent: false,
        },
      });
      const headers = headersOf(api.adminCreateOAuthClient);
      expect(isServerCall(headers)).toBe(true);
      expect(headers.get('cookie')).toBe('session=abc');
      expect(api.adminUnlinkClientResource).toHaveBeenCalledWith({
        headers: expect.any(Headers),
        params: { identifier: MCP, client_id: 'client-1' },
      });
      expect(result).toEqual({ record: RECORD, clientSecret: 'secret-1' });
    });

    it('registers a public app as native, without a secret', async () => {
      api.adminCreateOAuthClient.mockResolvedValue({ client_id: 'client-1' });
      builder.getOne.mockResolvedValue({
        ...CLIENT,
        tokenEndpointAuthMethod: 'none',
      });

      const result = await createService().create('user-1', userHeaders(), {
        ...request,
        type: 'public',
        redirectUris: ['http://127.0.0.1:8765/callback'],
      });

      expect(api.adminCreateOAuthClient).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            token_endpoint_auth_method: 'none',
            application_type: 'native',
          }) as unknown,
        }),
      );
      expect(result.clientSecret).toBeNull();
      expect(result.record.type).toBe('public');
    });

    it('does not unlink anything without the MCP resource', async () => {
      await createService({
        webappUrl: 'https://web.example.test',
        apiResourceUrl: API,
      }).create('user-1', userHeaders(), request);

      expect(api.adminUnlinkClientResource).not.toHaveBeenCalled();
    });

    it('deletes the app again if it cannot be unlinked from the MCP resource', async () => {
      api.adminUnlinkClientResource.mockRejectedValue(new Error('boom'));

      await expect(
        createService().create('user-1', userHeaders(), request),
      ).rejects.toThrow('boom');
      expect(api.deleteOAuthClient).toHaveBeenCalledWith({
        headers: expect.any(Headers),
        body: { client_id: 'client-1' },
      });
    });

    it('deletes the app if it cannot be read back, and reports the first error', async () => {
      builder.getOne.mockRejectedValue(new Error('database down'));
      api.deleteOAuthClient.mockRejectedValue(new Error('still down'));

      await expect(
        createService().create('user-1', userHeaders(), request),
      ).rejects.toThrow('database down');
      expect(api.deleteOAuthClient).toHaveBeenCalledTimes(1);
    });

    it('refuses an app over the per-user limit', async () => {
      builder.getCount.mockResolvedValue(MAX_DEVELOPER_APPS_PER_USER);

      await expect(
        createService().create('user-1', userHeaders(), request),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(api.adminCreateOAuthClient).not.toHaveBeenCalled();
    });

    it('refuses to register without the API resource', async () => {
      await expect(
        createService({ webappUrl: 'https://web.example.test' }).create(
          'user-1',
          userHeaders(),
          request,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('turns the provider’s validation errors into a 400 with its reason', async () => {
      api.adminCreateOAuthClient.mockRejectedValue(
        new APIError('BAD_REQUEST', {
          error: 'invalid_redirect_uri',
          error_description: 'web clients require https redirect URIs',
        }),
      );

      await expect(
        createService().create('user-1', userHeaders(), request),
      ).rejects.toThrow('web clients require https redirect URIs');
    });
  });

  it('updates only the fields sent, and clears a URL set to null', async () => {
    await createService().update('user-1', userHeaders(), 'client-1', {
      name: 'Renamed',
      homepageUrl: null,
    });

    expect(api.adminUpdateOAuthClient).toHaveBeenCalledWith({
      headers: expect.any(Headers),
      body: {
        client_id: 'client-1',
        update: {
          client_name: 'Renamed',
          client_uri: '',
          scope: API_TOKEN_SCOPES.join(' '),
        },
      },
    });
    expect(isServerCall(headersOf(api.adminUpdateOAuthClient))).toBe(true);
  });

  it('does not touch another user’s app', async () => {
    builder.getOne.mockResolvedValue(null);

    await expect(
      createService().update('user-2', userHeaders(), 'client-1', {
        name: 'Mine now',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      createService().remove('user-2', userHeaders(), 'client-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(api.adminUpdateOAuthClient).not.toHaveBeenCalled();
    expect(api.deleteOAuthClient).not.toHaveBeenCalled();
  });

  it('rotates the secret of a confidential app', async () => {
    await expect(
      createService().rotateSecret('user-1', userHeaders(), 'client-1'),
    ).resolves.toBe('secret-2');
    expect(isServerCall(headersOf(api.rotateClientSecret))).toBe(true);
  });

  it('refuses to rotate a public app’s secret', async () => {
    builder.getOne.mockResolvedValue({
      ...CLIENT,
      tokenEndpointAuthMethod: 'none',
    });

    await expect(
      createService().rotateSecret('user-1', userHeaders(), 'client-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(api.rotateClientSecret).not.toHaveBeenCalled();
  });

  it('deletes the user’s app', async () => {
    await createService().remove('user-1', userHeaders(), 'client-1');

    expect(api.deleteOAuthClient).toHaveBeenCalledWith({
      headers: expect.any(Headers),
      body: { client_id: 'client-1' },
    });
  });
});
