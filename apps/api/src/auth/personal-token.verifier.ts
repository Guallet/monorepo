import { Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { DataSource } from 'typeorm';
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

interface CountedRequest {
  email: string;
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
  ) {}

  async verify(token: string): Promise<PersonalTokenVerification> {
    const api = this.authService.instance.api as unknown as ApiKeyApi;
    const result = await api.verifyApiKey({ body: { key: token } });

    if (!result.valid || !result.key) {
      return { status: 'invalid' };
    }

    const { id, referenceId, permissions } = result.key;
    const counted = await this.countRequest(id);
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
      email: counted.email,
      scopes: Array.isArray(scopes) ? scopes : [],
    };
  }

  /**
   * Counts the request in the token's current window, or starts a new window
   * if that one is over, in one atomic statement. Returns `null` if the token
   * or its user was deleted meanwhile.
   */
  private async countRequest(keyId: string): Promise<CountedRequest | null> {
    const rows: CountedRequest[] = await this.dataSource.query(
      `WITH "owner" AS (
         SELECT k."id", u."email"
           FROM "apikey" k
           JOIN "users" u ON u."id" = k."referenceId"
          WHERE k."id" = $1
       )
       INSERT INTO "personal_token_rate_limits" AS r
              ("keyId", "windowStart", "requestCount")
       SELECT "id", now(), 1 FROM "owner"
       ON CONFLICT ("keyId") DO UPDATE
          SET "windowStart" = CASE
                WHEN r."windowStart" <= now() - $2 * interval '1 millisecond'
                THEN now() ELSE r."windowStart" END,
              "requestCount" = CASE
                WHEN r."windowStart" <= now() - $2 * interval '1 millisecond'
                THEN 1 ELSE LEAST(r."requestCount", $3) + 1 END
       RETURNING "requestCount",
                 (SELECT "email" FROM "owner") AS "email",
                 ceil(extract(epoch FROM "windowStart" - now()) + $2 / 1000.0)::int
                   AS "windowEndsIn"`,
      [
        keyId,
        PERSONAL_TOKEN_RATE_LIMIT.timeWindowMs,
        PERSONAL_TOKEN_RATE_LIMIT.maxRequests,
      ],
    );
    return rows.length > 0 ? rows[0] : null;
  }
}
