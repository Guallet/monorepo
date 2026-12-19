import {
  ExecutionContext,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from 'src/configuration';
import {
  MCP_INTERNAL_KEY_HEADER,
  MCP_USER_ID_HEADER,
  McpInternalGuard,
  McpInternalRequest,
} from './mcp-internal.guard';

const KEY = 'k'.repeat(40);

const createGuard = (internalApiKey?: string) =>
  new McpInternalGuard({
    get: () => ({ internalApiKey }),
  } as unknown as ConfigService<AppConfig>);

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
  it('accepts the internal key and exposes the user id', () => {
    const { request, context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_USER_ID_HEADER]: ' user-1 ',
    });

    expect(createGuard(KEY).canActivate(context)).toBe(true);
    expect(request.mcpUserId).toBe('user-1');
  });

  it('rejects requests when MCP is not configured', () => {
    const { context } = createContext({
      [MCP_INTERNAL_KEY_HEADER]: KEY,
      [MCP_USER_ID_HEADER]: 'user-1',
    });

    expect(() => createGuard().canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });

  it.each([
    [{ [MCP_USER_ID_HEADER]: 'user-1' }],
    [{ [MCP_INTERNAL_KEY_HEADER]: 'wrong', [MCP_USER_ID_HEADER]: 'user-1' }],
    [{ [MCP_INTERNAL_KEY_HEADER]: KEY }],
    [{ [MCP_INTERNAL_KEY_HEADER]: KEY, [MCP_USER_ID_HEADER]: '  ' }],
  ])('rejects missing or wrong credentials %#', (headers) => {
    const { context } = createContext(headers);

    expect(() => createGuard(KEY).canActivate(context)).toThrow(
      UnauthorizedException,
    );
  });
});
