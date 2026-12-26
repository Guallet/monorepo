import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { createLocalJWKSet, errors, jwtVerify } from 'jose';
import type { JSONWebKeySet, JWTVerifyGetKey } from 'jose';
import { Repository } from 'typeorm';
import { AppConfig, trimTrailingSlashes } from 'src/configuration';
import { OAuthConsent } from './entities/oauth-consent.entity';

/** The claims this API relies on, from a verified OAuth access token. */
export interface VerifiedAccessToken {
  userId: string;
  clientId: string;
  scopes: string[];
  /**
   * The token is bound to a client key (`cnf`, for example DPoP). It must be
   * refused wherever the proof of that key is not checked.
   */
  senderConstrained: boolean;
}

/** A user's current consent for an enabled client. */
export interface LiveConsent {
  /** Changes when the user disconnects the app and connects it again. */
  id: string;
  email: string;
  scopes: string[];
}

interface JwtApi {
  getJwks: () => Promise<JSONWebKeySet>;
}

/** Reload the key set for an unknown key at most this often. */
const JWKS_REFRESH_INTERVAL_MS = 30_000;

/** Reload the key set after this long, so a removed key stops being trusted. */
const JWKS_MAX_AGE_MS = 10 * 60_000;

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
 * 2. `findConsent` returns the scopes the user's consent for that client
 *    grants now, if the client is not disabled. Deleting a consent therefore
 *    cuts a client off at once, not when its token expires.
 */
@Injectable()
export class AccessTokenVerifier {
  private readonly logger = new Logger(AccessTokenVerifier.name);
  private readonly issuer?: string;
  private keySet?: JWTVerifyGetKey;
  private pendingLoad?: Promise<JWTVerifyGetKey>;
  private keySetLoadedAt = 0;
  /**
   * When each audience last forced a key set reload. Kept per audience, so
   * refused API tokens cannot use up the reload an MCP request needs after a
   * key rotation.
   */
  private readonly lastForcedRefreshAt = new Map<string, number>();

  constructor(
    private readonly authService: AuthService,
    @InjectRepository(OAuthConsent)
    private readonly consents: Repository<OAuthConsent>,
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
   *
   * Throws `503` if the signing keys cannot be loaded: the token may be valid,
   * so the client must retry rather than discard it.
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

    const { sub, azp, scope, cnf } = claims;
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
      senderConstrained: cnf !== undefined,
    };
  }

  /**
   * Returns the user's consent for the client, or `null` if there is none or
   * the client is disabled. The caller compares its scopes: the user may have
   * approved a narrower set since the token was issued.
   */
  async findConsent(
    userId: string,
    clientId: string,
  ): Promise<LiveConsent | null> {
    const consent = await this.consents
      .createQueryBuilder('consent')
      .innerJoin('consent.client', 'client')
      .innerJoin('consent.user', 'user')
      .select(['consent.id', 'consent.scopes', 'user.id', 'user.email'])
      .where('consent.userId = :userId', { userId })
      .andWhere('consent.clientId = :clientId', { clientId })
      // The column is nullable, and null means enabled.
      .andWhere('client.disabled IS NOT TRUE')
      .getOne();
    return (
      consent && {
        id: consent.id,
        email: consent.user.email,
        scopes: consent.scopes,
      }
    );
  }

  private async verifySignature(token: string, audience: string) {
    const options = {
      issuer: this.issuer,
      audience,
      // Only OAuth access tokens: rejects ID tokens signed with the same key.
      typ: 'at+jwt',
      requiredClaims: ['sub', 'azp', 'exp'],
    };

    // Loaded outside the `try`, so a failure is not taken for a bad token.
    const keySet = await this.getKeySet(audience, false);
    try {
      const { payload } = await jwtVerify(token, keySet, options);
      return payload;
    } catch (error) {
      if (!(error instanceof errors.JWKSNoMatchingKey)) {
        this.logger.debug(`Access token refused: ${String(error)}`);
        return null;
      }
    }

    // The signing key may have been rotated since the key set was loaded.
    const reloadedKeySet = await this.getKeySet(audience, true);
    try {
      const { payload } = await jwtVerify(token, reloadedKeySet, options);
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
    const expired = Date.now() - this.keySetLoadedAt > JWKS_MAX_AGE_MS;
    if (this.keySet && !mayRefresh && !expired) {
      return this.keySet;
    }

    // Requests that arrive during a load share it instead of starting another.
    this.pendingLoad ??= this.loadKeySet().finally(() => {
      this.pendingLoad = undefined;
    });
    const keySet = await this.pendingLoad;
    this.keySet = keySet;
    this.keySetLoadedAt = Date.now();
    if (mayRefresh) {
      // Only after a successful load: a failed one must not delay the next.
      this.lastForcedRefreshAt.set(audience, Date.now());
    }
    return keySet;
  }

  private async loadKeySet(): Promise<JWTVerifyGetKey> {
    // The jwt plugin is only registered when the OAuth provider is
    // configured, so its endpoints are absent from the inferred API type.
    const api = this.authService.instance.api as unknown as JwtApi;
    try {
      return createLocalJWKSet(await api.getJwks());
    } catch (error) {
      this.logger.error(
        'Could not load the token signing keys',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        'Access tokens cannot be verified right now. Try again shortly.',
      );
    }
  }
}
