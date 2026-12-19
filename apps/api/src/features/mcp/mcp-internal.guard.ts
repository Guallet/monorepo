import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { AppConfig } from 'src/configuration';

export const MCP_INTERNAL_KEY_HEADER = 'x-guallet-internal-key';
export const MCP_USER_ID_HEADER = 'x-guallet-user-id';

export interface McpInternalRequest extends Request {
  mcpUserId?: string;
}

/**
 * Authenticates the MCP app. The MCP app verifies the user's OAuth access
 * token itself and forwards the token subject as the user id; this guard only
 * trusts that id when the shared internal key matches.
 */
@Injectable()
export class McpInternalGuard implements CanActivate {
  private readonly expectedKey?: Buffer;

  constructor(configService: ConfigService<AppConfig>) {
    const key = configService.get('mcp', { infer: true })?.internalApiKey;
    this.expectedKey = key ? Buffer.from(key) : undefined;
  }

  canActivate(context: ExecutionContext): boolean {
    if (!this.expectedKey) {
      throw new ServiceUnavailableException('The MCP server is not enabled');
    }

    const request = context.switchToHttp().getRequest<McpInternalRequest>();
    const key = request.header(MCP_INTERNAL_KEY_HEADER);
    if (!key || !matches(key, this.expectedKey)) {
      throw new UnauthorizedException();
    }

    const userId = request.header(MCP_USER_ID_HEADER)?.trim();
    if (!userId) {
      throw new UnauthorizedException();
    }

    request.mcpUserId = userId;
    return true;
  }
}

/**
 * Constant-time comparison of the presented key. Only the key's length can
 * leak through timing, which reveals nothing useful about a random secret.
 */
const matches = (presented: string, expected: Buffer): boolean => {
  const candidate = Buffer.from(presented);
  return (
    candidate.length === expected.length && timingSafeEqual(candidate, expected)
  );
};
