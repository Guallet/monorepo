import { createMcpProtectedRequestHandler } from '@better-auth/mcp';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import type { AuthInfo } from '@modelcontextprotocol/server';
type JWTPayload = Parameters<
  Parameters<typeof createMcpProtectedRequestHandler>[1]
>[1];
import { READ_SCOPE } from './config.ts';
import type { McpAppConfig } from './config.ts';
import { GualletApiClient } from './guallet-api.ts';
import { registerTools } from './tools.ts';

export const SCOPES_SUPPORTED = [
  'openid',
  'profile',
  'offline_access',
  READ_SCOPE,
];

const SERVER_INSTRUCTIONS =
  "Read-only access to the user's personal finances in Guallet: accounts, " +
  'transactions, categories, budgets, properties, saving goals and regular payments. ' +
  'Use get_spending_summary for totals and search_transactions for individual ' +
  'transactions. Nothing can be changed through this server.';

export interface McpAppDependencies {
  version: string;
  fetch?: typeof globalThis.fetch;
  /** Problems with a request, most of them the client's. */
  onError?: (error: Error) => void;
  /** Failures of this server or of the API behind it. */
  onUnexpectedError?: (error: unknown) => void;
}

/**
 * Builds the MCP app's web-standard request handler:
 *
 * - `POST /mcp` (path of the resource URL): the MCP endpoint, protected by an
 *   access token audience-bound to the resource and carrying `guallet:read`.
 * - `GET /.well-known/oauth-protected-resource[/mcp]`: RFC 9728 metadata that
 *   points MCP clients at the API's authorization server.
 * - `GET /health`.
 */
export const createMcpApp = (
  config: McpAppConfig,
  dependencies: McpAppDependencies,
) => {
  const resourcePath = new URL(config.resourceUrl).pathname;
  const metadataPaths = new Set([
    '/.well-known/oauth-protected-resource',
    `/.well-known/oauth-protected-resource${resourcePath === '/' ? '' : resourcePath}`,
  ]);

  const mcpHandler = createMcpHandler(
    ({ authInfo }) => {
      const accessToken = authInfo?.token;
      if (!accessToken) {
        // Unreachable: the protected handler only forwards verified tokens.
        throw new Error('Missing access token');
      }

      const server = new McpServer(
        { name: 'guallet', title: 'Guallet', version: dependencies.version },
        { instructions: SERVER_INSTRUCTIONS },
      );
      registerTools(
        server,
        new GualletApiClient({
          apiUrl: config.apiUrl,
          internalApiKey: config.internalApiKey,
          accessToken,
          timeoutMs: config.apiRequestTimeoutMs,
          fetch: dependencies.fetch,
        }),
        dependencies.onUnexpectedError,
      );
      return server;
    },
    { onerror: dependencies.onError },
  );

  const protectedMcpHandler = createMcpProtectedRequestHandler(
    {
      issuer: config.issuer,
      audience: config.resourceUrl,
      jwksUrl: config.jwksUrl,
      // Only OAuth access tokens: rejects ID tokens signed with the same key.
      jwtVerifyOptions: { typ: 'at+jwt', requiredClaims: ['azp', 'sub'] },
      requiredScopes: [READ_SCOPE],
    },
    (request, claims) =>
      mcpHandler.fetch(request, {
        authInfo: toAuthInfo(request, claims, config),
      }),
  );

  const protectedResourceMetadata = {
    resource: config.resourceUrl,
    authorization_servers: [config.issuer],
    scopes_supported: SCOPES_SUPPORTED,
    bearer_methods_supported: ['header'],
    resource_name: 'Guallet',
  };

  const handle = async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);

    if (pathname === resourcePath) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders });
      }
      return withCors(await protectedMcpHandler(request));
    }

    if (metadataPaths.has(pathname) && request.method === 'GET') {
      return withCors(Response.json(protectedResourceMetadata));
    }

    if (pathname === '/health' && request.method === 'GET') {
      return Response.json({ status: 'ok' });
    }

    return new Response('Not Found', { status: 404 });
  };

  return async (request: Request): Promise<Response> => {
    try {
      return await handle(request);
    } catch (error) {
      dependencies.onUnexpectedError?.(error);
      // Without CORS headers a browser client would only see a network error.
      return withCors(new Response('Internal Server Error', { status: 500 }));
    }
  };
};

const toAuthInfo = (
  request: Request,
  claims: JWTPayload,
  config: McpAppConfig,
): AuthInfo => {
  const scope = typeof claims.scope === 'string' ? claims.scope : '';
  return {
    token:
      request.headers.get('authorization')?.replace(/^(Bearer|DPoP)\s+/i, '') ??
      '',
    clientId: typeof claims.azp === 'string' ? claims.azp : '',
    scopes: scope.split(' ').filter(Boolean),
    expiresAt: claims.exp,
    resource: new URL(config.resourceUrl),
    extra: { userId: claims.sub },
  };
};

// Browser-based MCP clients call the endpoint cross-origin with a bearer
// token (never cookies), so any origin may call it.
const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers':
    'authorization, content-type, dpop, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers':
    'www-authenticate, mcp-session-id, mcp-protocol-version',
};

const withCors = (response: Response): Response => {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
