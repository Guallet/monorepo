import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { createLocalJWKSet, errors, jwtVerify } from 'jose';
import type { JSONWebKeySet, JWTVerifyGetKey } from 'jose';
import { DataSource } from 'typeorm';
import { MCP_READ_SCOPE } from 'src/auth/mcp-oauth';
import { AppConfig, trimTrailingSlashes } from 'src/configuration';

export interface McpTokenSubject {
  userId: string;
  clientId: string;
}

interface JwtApi {
  getJwks: () => Promise<JSONWebKeySet>;
}

/** Reload the key set for an unknown key at most this often. */
const JWKS_REFRESH_INTERVAL_MS = 30_000;

/**
 * Verifies, inside the API, the user's OAuth access token that the MCP app
 * forwards, and checks that the user's consent for that client still exists.
 *
 * The MCP app verifies the token too; doing it again here means the shared
 * internal key alone cannot read anyone's data, and deleting a consent cuts
 * off a client at once instead of when its access token expires.
 */
@Injectable()
export class McpAccessTokenVerifier {
  private readonly logger = new Logger(McpAccessTokenVerifier.name);
  private readonly issuer?: string;
  private readonly audience?: string;
  private keySet?: JWTVerifyGetKey;
  private lastForcedRefreshAt = 0;

  constructor(
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
    configService: ConfigService<AppConfig>,
  ) {
    const auth = configService.get('auth', { infer: true });
    if (auth?.mcp) {
      this.issuer = `${trimTrailingSlashes(auth.baseUrl)}/auth`;
      this.audience = auth.mcp.resourceUrl;
    }
  }

  /** Returns the token's user and client, or `null` if it must be refused. */
  async verify(token: string): Promise<McpTokenSubject | null> {
    if (!this.issuer || !this.audience) {
      return null;
    }

    const claims = await this.verifySignature(token);
    if (!claims) {
      return null;
    }

    const { sub, azp, scope } = claims;
    if (
      typeof sub !== 'string' ||
      typeof azp !== 'string' ||
      typeof scope !== 'string' ||
      !scope.split(' ').includes(MCP_READ_SCOPE)
    ) {
      return null;
    }

    if (!(await this.hasConsent(sub, azp))) {
      return null;
    }
    return { userId: sub, clientId: azp };
  }

  private async verifySignature(token: string) {
    const options = {
      issuer: this.issuer,
      audience: this.audience,
      // Only OAuth access tokens: rejects ID tokens signed with the same key.
      typ: 'at+jwt',
      requiredClaims: ['sub', 'azp', 'exp'],
    };

    try {
      const { payload } = await jwtVerify(
        token,
        await this.getKeySet(false),
        options,
      );
      return payload;
    } catch (error) {
      if (!(error instanceof errors.JWKSNoMatchingKey)) {
        this.logger.debug(`MCP access token refused: ${String(error)}`);
        return null;
      }
    }

    // The signing key may have been rotated since the key set was loaded.
    try {
      const { payload } = await jwtVerify(
        token,
        await this.getKeySet(true),
        options,
      );
      return payload;
    } catch (error) {
      this.logger.debug(`MCP access token refused: ${String(error)}`);
      return null;
    }
  }

  private async getKeySet(refresh: boolean): Promise<JWTVerifyGetKey> {
    const mayRefresh =
      refresh &&
      Date.now() - this.lastForcedRefreshAt > JWKS_REFRESH_INTERVAL_MS;
    if (mayRefresh) {
      this.lastForcedRefreshAt = Date.now();
    }
    if (!this.keySet || mayRefresh) {
      // The jwt plugin is only registered when MCP is configured, so its
      // endpoints are absent from the statically inferred API type.
      const api = this.authService.instance.api as unknown as JwtApi;
      this.keySet = createLocalJWKSet(await api.getJwks());
    }
    return this.keySet;
  }

  private async hasConsent(userId: string, clientId: string) {
    const rows: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM "oauthConsent"
        WHERE "userId" = $1 AND "clientId" = $2 AND "scopes" @> $3::jsonb
        LIMIT 1`,
      [userId, clientId, JSON.stringify([MCP_READ_SCOPE])],
    );
    return rows.length > 0;
  }
}
