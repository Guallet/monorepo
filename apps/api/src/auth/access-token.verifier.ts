import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { createLocalJWKSet, errors, jwtVerify } from 'jose';
import type { JSONWebKeySet, JWTVerifyGetKey } from 'jose';
import { DataSource } from 'typeorm';
import { AppConfig, trimTrailingSlashes } from 'src/configuration';

/** The claims this API relies on, from a verified OAuth access token. */
export interface VerifiedAccessToken {
  userId: string;
  clientId: string;
  scopes: string[];
}

/** A consent that still grants the scopes a request needs. */
export interface LiveConsent {
  email: string;
}

interface JwtApi {
  getJwks: () => Promise<JSONWebKeySet>;
}

/** Reload the key set for an unknown key at most this often. */
const JWKS_REFRESH_INTERVAL_MS = 30_000;

/**
 * Verifies OAuth access tokens issued by this API's own authorization server
 * (Better Auth `oauth-provider` + `jwt`), for any of its protected resources.
 *
 * Verification is in two steps so callers can tell an invalid token (401)
 * from one that lacks a scope (403):
 *
 * 1. `verify` checks the signature against the API's JWKS, the issuer, the
 *    expected audience, `typ: at+jwt` (so ID tokens signed with the same key
 *    are refused), expiry, and the `sub`, `azp` and `scope` claims.
 * 2. `findConsent` checks that the user's consent for that client still
 *    grants the scopes, and that the client is not disabled. Deleting a
 *    consent therefore cuts a client off at once, not when its token expires.
 */
@Injectable()
export class AccessTokenVerifier {
  private readonly logger = new Logger(AccessTokenVerifier.name);
  private readonly issuer?: string;
  private keySet?: JWTVerifyGetKey;
  /**
   * When each audience last forced a key set reload. Kept per audience, so
   * refused API tokens cannot use up the reload an MCP request needs after a
   * key rotation.
   */
  private readonly lastForcedRefreshAt = new Map<string, number>();

  constructor(
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
    configService: ConfigService<AppConfig>,
  ) {
    const auth = configService.get('auth', { infer: true });
    if (auth?.oauth) {
      this.issuer = `${trimTrailingSlashes(auth.baseUrl)}/auth`;
    }
  }

  /**
   * Returns the token's user, client and scopes, or `null` if the token must
   * be refused. Always `null` when the authorization server is disabled.
   */
  async verify(
    token: string,
    audience: string,
  ): Promise<VerifiedAccessToken | null> {
    if (!this.issuer) {
      return null;
    }

    const claims = await this.verifySignature(token, audience);
    if (!claims) {
      return null;
    }

    const { sub, azp, scope } = claims;
    if (
      typeof sub !== 'string' ||
      typeof azp !== 'string' ||
      typeof scope !== 'string'
    ) {
      return null;
    }

    return {
      userId: sub,
      clientId: azp,
      scopes: scope.split(' ').filter(Boolean),
    };
  }

  /**
   * Returns the user's email if their consent for the client still grants
   * every scope in `scopes` and the client is enabled, otherwise `null`.
   */
  async findConsent(
    userId: string,
    clientId: string,
    scopes: readonly string[],
  ): Promise<LiveConsent | null> {
    const rows: { email: string }[] = await this.dataSource.query(
      `SELECT u."email"
         FROM "oauthConsent" c
         JOIN "oauthClient" oc ON oc."clientId" = c."clientId"
         JOIN "users" u ON u."id" = c."userId"
        WHERE c."userId" = $1
          AND c."clientId" = $2
          AND c."scopes" @> $3::jsonb
          AND oc."disabled" IS NOT TRUE
        LIMIT 1`,
      [userId, clientId, JSON.stringify(scopes)],
    );
    return rows.length > 0 ? { email: rows[0].email } : null;
  }

  private async verifySignature(token: string, audience: string) {
    const options = {
      issuer: this.issuer,
      audience,
      // Only OAuth access tokens: rejects ID tokens signed with the same key.
      typ: 'at+jwt',
      requiredClaims: ['sub', 'azp', 'exp'],
    };

    try {
      const { payload } = await jwtVerify(
        token,
        await this.getKeySet(audience, false),
        options,
      );
      return payload;
    } catch (error) {
      if (!(error instanceof errors.JWKSNoMatchingKey)) {
        this.logger.debug(`Access token refused: ${String(error)}`);
        return null;
      }
    }

    // The signing key may have been rotated since the key set was loaded.
    try {
      const { payload } = await jwtVerify(
        token,
        await this.getKeySet(audience, true),
        options,
      );
      return payload;
    } catch (error) {
      this.logger.debug(`Access token refused: ${String(error)}`);
      return null;
    }
  }

  private async getKeySet(
    audience: string,
    refresh: boolean,
  ): Promise<JWTVerifyGetKey> {
    const lastRefreshAt = this.lastForcedRefreshAt.get(audience) ?? 0;
    const mayRefresh =
      refresh && Date.now() - lastRefreshAt > JWKS_REFRESH_INTERVAL_MS;
    if (mayRefresh) {
      this.lastForcedRefreshAt.set(audience, Date.now());
    }
    if (!this.keySet || mayRefresh) {
      // The jwt plugin is only registered when the OAuth provider is
      // configured, so its endpoints are absent from the inferred API type.
      const api = this.authService.instance.api as unknown as JwtApi;
      this.keySet = createLocalJWKSet(await api.getJwks());
    }
    return this.keySet;
  }
}
