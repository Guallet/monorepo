import {
  ExecutionContext,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from 'src/configuration';
import { McpAccessTokenVerifier } from './mcp-access-token.verifier';
import {
  MCP_ACCESS_TOKEN_HEADER,
  MCP_INTERNAL_KEY_HEADER,
  McpInternalGuard,
  McpInternalRequest,
} from './mcp-internal.guard';

const KEY = 'k'.repeat(40);
const TOKEN = 'valid-token';

const verifier = {
  verify: vi.fn(async (token: string) =>
    token === TOKEN ? { userId: 'user-1', clientId: 'client-1' } : null,
  ),
};

const createGuard = (internalApiKey?: string) =>
  new McpInternalGuard(
    {
      get: () => ({ internalApiKey }),
    } as unknown as ConfigService<AppConfig>,
    verifier as unknown as McpAccessTokenVerifier,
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
  beforeEach(() => verifier.verify.mockClear());

  it('takes the user from the verified access token', async () => {
    const { request, context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_ACCESS_TOKEN_HEADER]: TOKEN,
    });

    await expect(createGuard(KEY).canActivate(context)).resolves.toBe(true);
    expect(request.mcpUserId).toBe('user-1');
    expect(verifier.verify).toHaveBeenCalledWith(TOKEN);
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
