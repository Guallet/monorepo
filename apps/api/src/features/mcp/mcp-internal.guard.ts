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
import { McpAccessTokenVerifier } from './mcp-access-token.verifier';

export const MCP_INTERNAL_KEY_HEADER = 'x-guallet-internal-key';
export const MCP_ACCESS_TOKEN_HEADER = 'x-guallet-access-token';

export interface McpInternalRequest extends Request {
  mcpUserId?: string;
}

/**
 * Authenticates calls from the MCP app. Both are required:
 *
 * - the shared internal key, so only the MCP app can call these routes;
 * - the user's OAuth access token, verified here as well as in the MCP app,
 *   with the user's consent for that client still in place. The user id comes
 *   from the token, so the key alone reads nothing.
 */
@Injectable()
export class McpInternalGuard implements CanActivate {
  private readonly expectedKey?: Buffer;

  constructor(
    configService: ConfigService<AppConfig>,
    private readonly tokenVerifier: McpAccessTokenVerifier,
  ) {
    const key = configService.get('mcp', { infer: true })?.internalApiKey;
    this.expectedKey = key ? Buffer.from(key) : undefined;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.expectedKey) {
      throw new ServiceUnavailableException('The MCP server is not enabled');
    }

    const request = context.switchToHttp().getRequest<McpInternalRequest>();
    const key = request.header(MCP_INTERNAL_KEY_HEADER);
    if (!key || !matches(key, this.expectedKey)) {
      throw new UnauthorizedException();
    }

    const token = request.header(MCP_ACCESS_TOKEN_HEADER)?.trim();
    const subject = token ? await this.tokenVerifier.verify(token) : null;
    if (!subject) {
      throw new UnauthorizedException();
    }

    request.mcpUserId = subject.userId;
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
