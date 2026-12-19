import { Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { DataSource } from 'typeorm';
import { PERSONAL_TOKEN_PERMISSION_KEY } from './personal-access-tokens';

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
  error: {
    code?: string;
    details?: { tryAgainIn?: number };
  } | null;
  key: {
    id: string;
    referenceId: string;
    permissions: Record<string, string[]> | null;
  } | null;
}

interface ApiKeyApi {
  verifyApiKey: (input: {
    body: { key: string };
  }) => Promise<VerifyApiKeyResult>;
}

/**
 * Verifies personal access tokens with Better Auth's `api-key` plugin. It
 * checks the hash, `enabled`, expiry and the per-token rate limit, and counts
 * the request (which also records when the token was last used).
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
      if (result.error?.code === 'RATE_LIMITED') {
        const retryInMs = result.error.details?.tryAgainIn ?? 1000;
        return {
          status: 'rate_limited',
          retryAfterSeconds: Math.max(1, Math.ceil(retryInMs / 1000)),
        };
      }
      return { status: 'invalid' };
    }

    const { id, referenceId, permissions } = result.key;
    const rows: { email: string }[] = await this.dataSource.query(
      `SELECT "email" FROM "users" WHERE "id" = $1`,
      [referenceId],
    );
    if (rows.length === 0) {
      return { status: 'invalid' };
    }

    const scopes = permissions?.[PERSONAL_TOKEN_PERMISSION_KEY];
    return {
      status: 'valid',
      keyId: id,
      userId: referenceId,
      email: rows[0].email,
      scopes: Array.isArray(scopes) ? scopes : [],
    };
  }
}
