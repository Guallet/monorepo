import { hash } from './classification.logic';
import { Injectable, OnModuleDestroy, Module } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from 'src/configuration';
import { DecisionError } from './http/safe-http-client';
export const CLASSIFICATION_QUEUE = 'classify-transactions';
@Injectable()
export class ClassificationLimits implements OnModuleDestroy {
  private readonly redis: Redis;
  constructor(private readonly config: ConfigService<AppConfig>) {
    this.redis = new Redis({
      ...config.getOrThrow('redis', { infer: true }),
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      // A connected but unresponsive Redis must not hang a classification or
      // a connection test; the caller's retry or best-effort handler runs.
      commandTimeout: 3000,
      // A timed-out command stays queued on the socket; destroy a socket that
      // stops replying so the client reconnects instead of piling up.
      socketTimeout: 5000,
      // Never replay a command after a reconnect: its caller may already have
      // timed out, so a late budget reservation would charge for nothing.
      autoResendUnfulfilledCommands: false,
    });
    this.redis.on('error', () => {});
  }
  onModuleDestroy() {
    this.redis.disconnect();
  }
  /**
   * Reserves `requests` provider calls in the connection's per-minute budget,
   * all or nothing, so a multi-batch classification never stops halfway and
   * repeats batches it already paid for.
   */
  async request({
    userId,
    connectionId,
    requests = 1,
  }: {
    userId: string;
    connectionId: string;
    requests?: number;
  }) {
    const redis = this.redis;
    const key = `classification:${hash(userId)}:${connectionId}`;
    const limit = this.config.getOrThrow('decision', {
      infer: true,
    }).requestsPerMinute;
    // A reservation larger than the whole budget could never succeed.
    if (requests > limit) throw new DecisionError('protocol');
    const wait = Number(
      await redis.eval(
        `
      local cooldown = redis.call('PTTL', KEYS[2])
      if cooldown > 0 then return cooldown end
      local cost = tonumber(ARGV[2])
      local n = redis.call('INCRBY', KEYS[1], cost)
      if n == cost then redis.call('PEXPIRE', KEYS[1], 60000) end
      if n > tonumber(ARGV[1]) then
        redis.call('DECRBY', KEYS[1], cost)
        return math.max(redis.call('PTTL', KEYS[1]), 1)
      end
      return 0
    `,
        2,
        `${key}:requests`,
        `${key}:cooldown`,
        limit,
        requests,
      ),
    );
    if (wait > 0) throw new DecisionError('rate_limit', wait);
  }
  async cooldown({
    userId,
    connectionId,
    delay,
  }: {
    userId: string;
    connectionId: string;
    delay: number;
  }) {
    const redis = this.redis;
    await redis.set(
      `classification:${hash(userId)}:${connectionId}:cooldown`,
      '1',
      'PX',
      delay,
    );
  }
  async clear({ userId }: { userId: string }) {
    const redis = this.redis;
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(
        //NOSONAR -- Each SCAN page depends on the prior cursor.
        cursor,
        'MATCH',
        `classification:${hash(userId)}:*`,
        'COUNT',
        100,
      );
      cursor = next;
      if (keys.length) await redis.del(...keys); //NOSONAR -- Delete this page before scanning the next.
    } while (cursor !== '0');
  }
}

@Module({ providers: [ClassificationLimits], exports: [ClassificationLimits] })
export class ClassificationLimitsModule {}
