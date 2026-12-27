import {
  ExecutionContext,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from 'src/configuration';
import { AccessTokenVerifier } from 'src/auth/access-token.verifier';
import { OAuthAppUsageRecorder } from 'src/auth/oauth-app-usage.recorder';
import {
  MCP_ACCESS_TOKEN_HEADER,
  MCP_INTERNAL_KEY_HEADER,
  McpInternalGuard,
  McpInternalRequest,
} from './mcp-internal.guard';

const KEY = 'k'.repeat(40);
const TOKEN = 'valid-token';
const RESOURCE = 'http://localhost:5100/mcp';

let tokenScopes: string[];
let consent: { id: string; email: string; scopes: string[] } | null;

const verifier = {
  verify: vi.fn(async (token: string) =>
    token === TOKEN
      ? { userId: 'user-1', clientId: 'client-1', scopes: tokenScopes }
      : null,
  ),
  findConsent: vi.fn(async () => consent),
};
const appUsage = { record: vi.fn() };

const createGuard = (
  internalApiKey?: string,
  mcpResourceUrl: string | null = RESOURCE,
) =>
  new McpInternalGuard(
    {
      get: (key: string) =>
        key === 'mcp' ? { internalApiKey } : { oauth: { mcpResourceUrl } },
    } as unknown as ConfigService<AppConfig>,
    verifier as unknown as AccessTokenVerifier,
    appUsage as unknown as OAuthAppUsageRecorder,
  );

const createContext = (headers: Record<string, string>) => {
  const request = {
    header: (name: string) => headers[name.toLowerCase()],
  } as McpInternalRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { request, context };
};

describe('McpInternalGuard', () => {
  beforeEach(() => {
    tokenScopes = ['openid', 'guallet:read'];
    consent = {
      id: 'consent-1',
      email: 'user@example.com',
      scopes: ['guallet:read'],
    };
    verifier.verify.mockClear();
    verifier.findConsent.mockClear();
    appUsage.record.mockClear();
  });

  it('takes the user from the verified access token', async () => {
    const { request, context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY).canActivate(context)).resolves.toBe(true);
    expect(request.mcpUserId).toBe('user-1');
    expect(verifier.verify).toHaveBeenCalledWith(TOKEN, RESOURCE);
    expect(verifier.findConsent).toHaveBeenCalledWith('user-1', 'client-1');
    expect(appUsage.record).toHaveBeenCalledWith({
      consentId: 'consent-1',
      userId: 'user-1',
      clientId: 'client-1',
    });
  });

  it('rejects a token without the read scope', async () => {
    tokenScopes = ['openid', 'transactions:read'];
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY).canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(verifier.findConsent).not.toHaveBeenCalled();
  });

  it('rejects a token whose consent no longer grants the read scope', async () => {
    consent = {
      id: 'consent-1',
      email: 'user@example.com',
      scopes: ['openid'],
    };
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY).canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a token whose consent was revoked', async () => {
    consent = null;
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY).canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(appUsage.record).not.toHaveBeenCalled();
  });

  it('rejects requests when only the API resource is configured', async () => {
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY, null).canActivate(context)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('rejects requests when MCP is not configured', async () => {
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard().canActivate(context)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('does not check the token when the key is wrong', async () => {
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: 'wrong',
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY).canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it.each([
    [{ [MCP_ACCESS_TOKEN_HEADER]: TOKEN }],
    [{ [MCP_INTERNAL_KEY_HEADER]: KEY }],
    [{ [MCP_INTERNAL_KEY_HEADER]: KEY, [MCP_ACCESS_TOKEN_HEADER]: '  ' }],
    [{ [MCP_INTERNAL_KEY_HEADER]: KEY, [MCP_ACCESS_TOKEN_HEADER]: 'other' }],
  ])('rejects missing or invalid credentials %#', async (headers) => {
    const { context } = createContext(headers);

    await expect(createGuard(KEY).canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
