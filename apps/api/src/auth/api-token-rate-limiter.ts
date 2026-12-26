import { Inject, Injectable } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { tokenCaller, type TokenAuthContext } from './user-principal';

/** How a token request counts against its limits. */
export type ApiTokenRequestKind = 'read' | 'write';

/**
 * Limits for requests made with tokens, per OAuth app and user or per personal
 * token, each over one minute. Sessions are not limited here. Personal tokens
 * also have their own total limit in `PersonalTokenVerifier`.
 */
export const API_TOKEN_RATE_LIMITS: Record<
  ApiTokenRequestKind,
  { limit: number; ttlMs: number }
> = {
  read: { limit: 300, ttlMs: 60_000 },
  write: { limit: 60, ttlMs: 60_000 },
};

/** Methods that change nothing. */
export const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export type ApiTokenRateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

/**
 * Counts token requests in the throttler's storage, which is in memory and so
 * per API instance.
 */
@Injectable()
export class ApiTokenRateLimiter {
  constructor(
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
  ) {}

  async consume(
    userId: string,
    auth: TokenAuthContext,
    method: string,
  ): Promise<ApiTokenRateLimitResult> {
    const kind: ApiTokenRequestKind = READ_METHODS.has(method.toUpperCase())
      ? 'read'
      : 'write';
    const { limit, ttlMs } = API_TOKEN_RATE_LIMITS[kind];
    const caller = tokenCaller(userId, auth);
    const throttlerName = `api-token-${kind}`;

    const record = await this.storage.increment(
      `${throttlerName}:${caller}`,
      ttlMs,
      limit,
      ttlMs,
      throttlerName,
    );
    if (!record.isBlocked) {
      return { allowed: true };
    }
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(record.timeToBlockExpire)),
    };
  }
}
