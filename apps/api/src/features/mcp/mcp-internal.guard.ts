import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'node:crypto';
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
  private readonly expectedKeyDigest?: Buffer;

  constructor(configService: ConfigService<AppConfig>) {
    const key = configService.get('mcp', { infer: true })?.internalApiKey;
    this.expectedKeyDigest = key ? digest(key) : undefined;
  }

  canActivate(context: ExecutionContext): boolean {
    if (!this.expectedKeyDigest) {
      throw new ServiceUnavailableException('The MCP server is not enabled');
    }

    const request = context.switchToHttp().getRequest<McpInternalRequest>();
    const key = request.header(MCP_INTERNAL_KEY_HEADER);
    if (!key || !timingSafeEqual(digest(key), this.expectedKeyDigest)) {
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

const digest = (value: string): Buffer =>
  createHash('sha256').update(value).digest();
