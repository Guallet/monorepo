import { defaultKeyHasher } from '@better-auth/api-key';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { User } from 'src/features/users/entities/user.entity';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { ApiKey } from './entities/api-key.entity';
import {
  PERSONAL_TOKEN_PERMISSION_KEY,
  PERSONAL_TOKEN_RATE_LIMIT,
} from './personal-access-tokens';

export type PersonalTokenVerification =
  | {
      status: 'valid';
      keyId: string;
      userId: string;
      email: string;
      scopes: string[];
    }
  | { status: 'invalid' }
  | { status: 'rate_limited'; retryAfterSeconds: number };

interface VerifyApiKeyResult {
  valid: boolean;
  key: {
    id: string;
    referenceId: string;
    permissions: Record<string, string[]> | null;
  } | null;
}

const FOREIGN_KEY_VIOLATION = '23503';

interface CountedRequest {
  requestCount: number;
  /** Seconds until the current window ends. */
  windowEndsIn: number;
}

interface ApiKeyApi {
  verifyApiKey: (input: {
    body: { key: string };
  }) => Promise<VerifyApiKeyResult>;
}

/**
 * Verifies personal access tokens with Better Auth's `api-key` plugin. It
 * checks the hash, `enabled` and expiry, and records when the token was last
 * used. The per-token rate limit is applied here, in PostgreSQL, so it holds
 * across API instances.
 *
 * Scopes are returned, not checked: `ApiAuthGuard` compares them with the
 * endpoint's `@ApiScopes`, as it does for OAuth tokens.
 */
@Injectable()
export class PersonalTokenVerifier {
  constructor(
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
    @InjectRepository(ApiKey)
    private readonly apiKeys: Repository<ApiKey>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  /**
   * Throws `503` if the plugin cannot verify a token that exists: the token
   * may be valid, so the client must retry rather than discard it.
   */
  async verify(token: string): Promise<PersonalTokenVerification> {
    // The plugin logs an error for every refused key and deletes an expired
    // one when it is used, so it only gets keys that are live.
    if (!(await this.isLive(token))) {
      return { status: 'invalid' };
    }

    const api = this.authService.instance.api as unknown as ApiKeyApi;
    const result = await api.verifyApiKey({ body: { key: token } });
    if (!result.valid || !result.key) {
      // The plugin reports a failed query as an invalid key too. If the key is
      // still live, it was not revoked meanwhile, so that is what happened.
      if (await this.isLive(token)) {
        throw new ServiceUnavailableException(
          'Personal access tokens cannot be verified right now. Try again shortly.',
        );
      }
      return { status: 'invalid' };
    }

    const { id, referenceId, permissions } = result.key;
    const user = await this.users.findOne({
      where: { id: referenceId },
      select: { id: true, email: true },
    });
    const counted = user && (await this.countRequest(id));
    if (!counted) {
      return { status: 'invalid' };
    }
    if (counted.requestCount > PERSONAL_TOKEN_RATE_LIMIT.maxRequests) {
      return {
        status: 'rate_limited',
        retryAfterSeconds: Math.max(1, counted.windowEndsIn),
      };
    }

    const scopes = permissions?.[PERSONAL_TOKEN_PERMISSION_KEY];
    return {
      status: 'valid',
      keyId: id,
      userId: referenceId,
      email: user.email,
      scopes: Array.isArray(scopes) ? scopes : [],
    };
  }

  /** Whether the token exists, is enabled and has not expired. */
  private async isLive(token: string): Promise<boolean> {
    const key = await this.apiKeys.findOne({
      where: { key: await defaultKeyHasher(token) },
      select: { id: true, enabled: true, expiresAt: true },
    });
    return (
      key !== null &&
      key.enabled !== false &&
      (key.expiresAt === null || key.expiresAt.getTime() > Date.now())
    );
  }

  /**
   * Counts the request in the token's current window, or starts a new window
   * if that one is over. Returns `null` if the token was deleted meanwhile.
   *
   * Raw SQL because this must be one atomic statement, and TypeORM's upsert
   * can only set columns to the inserted values, not to the `CASE`
   * expressions that decide between the old window and a new one.
   */
  private async countRequest(keyId: string): Promise<CountedRequest | null> {
    try {
      const rows: CountedRequest[] = await this.dataSource.query(
        `INSERT INTO "personal_token_rate_limits" AS r
                ("keyId", "windowStart", "requestCount")
         VALUES ($1, now(), 1)
         ON CONFLICT ("keyId") DO UPDATE
            SET "windowStart" = CASE
                  WHEN r."windowStart" <= now() - $2 * interval '1 millisecond'
                  THEN now() ELSE r."windowStart" END,
                "requestCount" = CASE
                  WHEN r."windowStart" <= now() - $2 * interval '1 millisecond'
                  THEN 1 ELSE LEAST(r."requestCount", $3) + 1 END
         RETURNING "requestCount",
                   ceil(extract(epoch FROM "windowStart" - now()) + $2 / 1000.0)::int
                     AS "windowEndsIn"`,
        [
          keyId,
          PERSONAL_TOKEN_RATE_LIMIT.timeWindowMs,
          PERSONAL_TOKEN_RATE_LIMIT.maxRequests,
        ],
      );
      return rows[0];
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === FOREIGN_KEY_VIOLATION
      ) {
        return null;
      }
      throw error;
    }
  }
}
