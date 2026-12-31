import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { createServer } from 'node:http';
import type { IncomingHttpHeaders, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { inspect } from 'node:util';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import type { CryptoKey } from 'jose';
import type { McpAppConfig } from './config.ts';
import { createMcpApp } from './server.ts';

const RESOURCE = 'http://localhost:5100/mcp';
const INTERNAL_KEY = 'i'.repeat(40);
/** Stands for the user's data in an answer of the API. */
const MARKER = 'rent';

describe('MCP app', () => {
  let api: Server;
  let apiRequests: { url: string; headers: IncomingHttpHeaders }[];
  let config: McpAppConfig;
  let privateKey: CryptoKey;
  let handler: (request: Request) => Promise<Response>;
  const onUnexpectedError = vi.fn();

  beforeAll(async () => {
    const keys = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
    privateKey = keys.privateKey;
    const jwks = {
      keys: [{ ...(await exportJWK(keys.publicKey)), kid: 'k1', alg: 'EdDSA' }],
    };

    api = createServer((request, response) => {
      const url = request.url ?? '';
      if (url === '/auth/jwks') {
        response.setHeader('content-type', 'application/json');
        response.end(JSON.stringify(jwks));
        return;
      }

      apiRequests.push({ url, headers: request.headers });
      response.setHeader('content-type', 'application/json');
      if (url.startsWith('/internal/mcp/accounts')) {
        response.end(
          JSON.stringify([{ id: 'a1', name: 'Current', balance: '10.00' }]),
        );
      } else if (url.startsWith('/internal/mcp/budgets')) {
        response.statusCode = 401;
        response.end(JSON.stringify({ message: 'Unauthorized' }));
      } else if (url.startsWith('/internal/mcp/transactions')) {
        response.statusCode = 400;
        response.end(
          JSON.stringify({ message: 'Validation failed', error: 'bad dates' }),
        );
      } else if (url.startsWith('/internal/mcp/categories')) {
        response.end(`${MARKER} is not JSON`);
      } else {
        response.statusCode = 500;
        response.end(JSON.stringify({ message: `Failed: ${MARKER}` }));
      }
    });
    await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
    const apiUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;

    config = {
      port: 0,
      resourceUrl: RESOURCE,
      apiUrl,
      issuer: `${apiUrl}/auth`,
      jwksUrl: `${apiUrl}/auth/jwks`,
      internalApiKey: INTERNAL_KEY,
      apiRequestTimeoutMs: 2_000,
    };
    handler = createMcpApp(config, { version: 'test', onUnexpectedError });
  });

  afterAll(() => new Promise<void>((resolve) => api.close(() => resolve())));

  beforeEach(() => {
    apiRequests = [];
    onUnexpectedError.mockClear();
  });

  const signToken = (
    claims: Record<string, unknown> = {},
    audience = RESOURCE,
  ) =>
    new SignJWT({
      scope: 'openid offline_access guallet:read',
      azp: 'client-1',
      ...claims,
    })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'k1', typ: 'at+jwt' })
      .setSubject('user-1')
      .setIssuer(config.issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);

  const connect = async (token: string) => {
    const client = new Client({ name: 'test-client', version: '1.0.0' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(RESOURCE), {
        requestInit: { headers: { authorization: `Bearer ${token}` } },
        fetch: (url, init) => handler(new Request(url, init)),
      }),
    );
    return client;
  };

  it('serves protected resource metadata', async () => {
    for (const path of [
      '/.well-known/oauth-protected-resource/mcp',
      '/.well-known/oauth-protected-resource',
    ]) {
      const response = await handler(
        new Request(`http://localhost:5100${path}`),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        resource: RESOURCE,
        authorization_servers: [config.issuer],
        scopes_supported: expect.arrayContaining(['guallet:read']),
      });
    }
  });

  it('challenges requests without a token', async () => {
    const response = await handler(
      new Request(RESOURCE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toContain(
      'resource_metadata="http://localhost:5100/.well-known/oauth-protected-resource/mcp"',
    );
    expect(response.headers.get('access-control-expose-headers')).toContain(
      'www-authenticate',
    );
  });

  it.each([
    [
      'a token for another resource',
      () => signToken({}, 'https://other.example.com/mcp'),
      401,
    ],
    [
      'a token without the read scope',
      () => signToken({ scope: 'openid' }),
      403,
    ],
  ])('rejects %s', async (_name, createToken, status) => {
    const response = await handler(
      new Request(RESOURCE, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${await createToken()}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      }),
    );

    expect(response.status).toBe(status);
    expect(apiRequests).toHaveLength(0);
  });

  it('lists the read-only tools', async () => {
    const client = await connect(await signToken());

    const { tools } = await client.listTools();

    expect(tools.map(({ name }) => name).sort()).toEqual([
      'get_profile',
      'get_spending_summary',
      'list_accounts',
      'list_budgets',
      'list_categories',
      'list_properties',
      'list_regular_payments',
      'list_saving_goals',
      'search_transactions',
    ]);
    expect(tools.every(({ annotations }) => annotations?.readOnlyHint)).toBe(
      true,
    );
    await client.close();
  });

  it('calls the API with the internal key and the token in an internal header', async () => {
    const token = await signToken();
    const client = await connect(token);

    const result = await client.callTool({
      name: 'list_accounts',
      arguments: {},
    });

    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      {
        type: 'text',
        text: JSON.stringify([{ id: 'a1', name: 'Current', balance: '10.00' }]),
      },
    ]);
    expect(apiRequests).toHaveLength(1);
    expect(apiRequests[0]?.headers['x-guallet-access-token']).toBe(token);
    expect(apiRequests[0]?.headers['x-guallet-internal-key']).toBe(
      INTERNAL_KEY,
    );
    expect(apiRequests[0]?.headers.authorization).toBeUndefined();
    await client.close();
  });

  it('passes filters as query parameters and reports validation errors', async () => {
    const client = await connect(await signToken());

    const result = await client.callTool({
      name: 'search_transactions',
      arguments: {
        search: 'coffee',
        accountIds: ['3b241101-e2bb-4255-8caf-4136c566a962'],
        limit: 5,
      },
    });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      { type: 'text', text: 'Validation failed: bad dates' },
    ]);
    const url = new URL(apiRequests[0]?.url ?? '', 'http://api');
    expect(url.pathname).toBe('/internal/mcp/transactions');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      search: 'coffee',
      accountIds: '3b241101-e2bb-4255-8caf-4136c566a962',
      limit: '5',
    });
    await client.close();
  });

  it.each([
    [
      'hides unexpected API errors from the model',
      'list_saving_goals',
      'Guallet could not complete the request. Try again later.',
      true,
    ],
    [
      'passes on what was wrong with the input',
      'search_transactions',
      'Validation failed: bad dates',
      false,
    ],
    [
      'tells the model to reconnect when the API refuses the token',
      'list_budgets',
      'Access to Guallet was revoked or has expired. Ask the user to reconnect this app to Guallet.',
      false,
    ],
  ])('%s', async (_name, tool, text, isReported) => {
    const client = await connect(await signToken());

    const result = await client.callTool({ name: tool, arguments: {} });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([{ type: 'text', text }]);
    expect(onUnexpectedError).toHaveBeenCalledTimes(isReported ? 1 : 0);
    await client.close();
  });

  it.each([
    [
      'a failure',
      'list_saving_goals',
      'API request saving-goals failed with status 500',
    ],
    [
      'an unreadable answer',
      'list_categories',
      'Invalid JSON from the API for categories',
    ],
  ])('reports %s of the API without its text', async (_name, tool, message) => {
    const client = await connect(await signToken());

    await client.callTool({ name: tool, arguments: {} });

    expect(onUnexpectedError).toHaveBeenCalledTimes(1);
    const reported: unknown = onUnexpectedError.mock.calls[0]?.[0];
    expect(reported).toMatchObject({ message });
    // Every property, the stack and a cause included.
    expect(inspect(reported, { showHidden: true })).not.toContain(MARKER);
    await client.close();
  });

  it('lets browser clients read the answer to a failed request', async () => {
    const request = {
      url: RESOURCE,
      method: 'POST',
      get headers(): Headers {
        throw new Error('broken request');
      },
    } as Request;

    const response = await handler(request);

    expect(response.status).toBe(500);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(onUnexpectedError).toHaveBeenCalledTimes(1);
  });

  it('reports a request it could not handle', async () => {
    const response = await handler({ url: 'not a URL' } as Request);

    expect(response.status).toBe(500);
    expect(onUnexpectedError).toHaveBeenCalledTimes(1);
  });

  it('answers health checks and unknown paths', async () => {
    expect(
      (await handler(new Request('http://localhost:5100/health'))).status,
    ).toBe(200);
    expect(
      (await handler(new Request('http://localhost:5100/other'))).status,
    ).toBe(404);
  });
});
