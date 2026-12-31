import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ExpectedUnavailableException } from 'src/utils/expected-unavailable.exception';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { AppConfig } from 'src/configuration';
import { AccessTokenVerifier } from 'src/auth/access-token.verifier';
import { MCP_READ_SCOPE } from 'src/auth/mcp-oauth';
import { OAuthAppUsageRecorder } from 'src/auth/oauth-app-usage.recorder';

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
 *   from the token, so the key alone reads nothing. A DPoP-bound token is
 *   accepted: the MCP app checks its proof before calling.
 */
@Injectable()
export class McpInternalGuard implements CanActivate {
  private readonly expectedKey?: Buffer;
  private readonly resourceUrl?: string;

  constructor(
    configService: ConfigService<AppConfig>,
    private readonly tokenVerifier: AccessTokenVerifier,
    private readonly appUsage: OAuthAppUsageRecorder,
  ) {
    const key = configService.get('mcp', { infer: true })?.internalApiKey;
    this.resourceUrl = configService.get('auth', {
      infer: true,
    })?.oauth?.mcpResourceUrl;
    this.expectedKey = key && this.resourceUrl ? Buffer.from(key) : undefined;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.expectedKey) {
      throw new ExpectedUnavailableException('The MCP server is not enabled');
    }

    const request = context.switchToHttp().getRequest<McpInternalRequest>();
    const key = request.header(MCP_INTERNAL_KEY_HEADER);
    if (!key || !matches(key, this.expectedKey)) {
      throw new UnauthorizedException();
    }

    const token = request.header(MCP_ACCESS_TOKEN_HEADER)?.trim();
    const userId = token ? await this.verifyToken(token) : null;
    if (!userId) {
      throw new UnauthorizedException();
    }

    request.mcpUserId = userId;
    return true;
  }

  /** Returns the token's user if it may still read through the MCP app. */
  private async verifyToken(token: string): Promise<string | null> {
    const verified = await this.tokenVerifier.verify(token, this.resourceUrl!);
    if (!verified?.scopes.includes(MCP_READ_SCOPE)) {
      return null;
    }

    const consent = await this.tokenVerifier.findConsent(
      verified.userId,
      verified.clientId,
    );
    if (!consent?.scopes.includes(MCP_READ_SCOPE)) {
      return null;
    }
    this.appUsage.record({
      consentId: consent.id,
      userId: verified.userId,
      clientId: verified.clientId,
    });
    return verified.userId;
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
