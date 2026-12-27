import { ThrottlerStorageService } from '@nestjs/throttler';
import {
  API_TOKEN_RATE_LIMITS,
  ApiTokenRateLimiter,
} from './api-token-rate-limiter';

describe('ApiTokenRateLimiter', () => {
  let storage: ThrottlerStorageService;
  let limiter: ApiTokenRateLimiter;

  const pat = { type: 'pat' as const, keyId: 'key-1', scopes: [] };
  const oauth = (clientId: string) => ({
    type: 'oauth' as const,
    clientId,
    scopes: [],
  });

  beforeEach(() => {
    storage = new ThrottlerStorageService();
    limiter = new ApiTokenRateLimiter(storage);
  });

  afterEach(() => {
    storage.onApplicationShutdown();
  });

  const exhaust = async (
    userId: string,
    auth: typeof pat | ReturnType<typeof oauth>,
    method: string,
    times: number,
  ) => {
    for (let i = 0; i < times; i++) {
      await limiter.consume(userId, auth, method);
    }
  };

  it('allows writes up to the limit, then answers with a retry time', async () => {
    const { limit } = API_TOKEN_RATE_LIMITS.write;
    await exhaust('user-1', pat, 'POST', limit);

    const result = await limiter.consume('user-1', pat, 'DELETE');
    expect(result).toMatchObject({ allowed: false });
    expect(
      result.allowed ? 0 : result.retryAfterSeconds,
    ).toBeGreaterThanOrEqual(1);
  });

  it('keeps reads and writes apart', async () => {
    await exhaust('user-1', pat, 'PATCH', API_TOKEN_RATE_LIMITS.write.limit);

    await expect(limiter.consume('user-1', pat, 'GET')).resolves.toEqual({
      allowed: true,
    });
  });

  it('limits an OAuth app per user', async () => {
    const app = oauth('client-1');
    await exhaust('user-1', app, 'POST', API_TOKEN_RATE_LIMITS.write.limit);

    await expect(limiter.consume('user-1', app, 'POST')).resolves.toMatchObject(
      { allowed: false },
    );
    await expect(limiter.consume('user-2', app, 'POST')).resolves.toEqual({
      allowed: true,
    });
    await expect(
      limiter.consume('user-1', oauth('client-2'), 'POST'),
    ).resolves.toEqual({ allowed: true });
  });

  it('counts HEAD as a read', async () => {
    await exhaust('user-1', pat, 'HEAD', API_TOKEN_RATE_LIMITS.read.limit);

    await expect(limiter.consume('user-1', pat, 'get')).resolves.toMatchObject({
      allowed: false,
    });
  });
});
