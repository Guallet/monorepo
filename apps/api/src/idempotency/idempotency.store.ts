import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { IdempotencyKey } from './entities/idempotency-key.entity';

/** How long a stored response is replayed for. */
export const IDEMPOTENCY_KEY_TTL_HOURS = 24;

/**
 * How long a request may hold its key before a retry can take it over. A
 * request that crashed the process never completes; without this its key
 * would answer `409` until it expires.
 */
export const IDEMPOTENCY_STALE_AFTER_MINUTES = 5;

export interface StoredResponse {
  status: number;
  /** The response body; `undefined` for an empty body. */
  body: unknown;
}

/**
 * A key held by one request. `claimId` changes when another request takes the
 * key over, so the earlier one can no longer complete or release it.
 */
export interface HeldKey {
  caller: string;
  key: string;
  claimId: string;
}

/** What happened when a request tried to take its idempotency key. */
export type IdempotencyClaim =
  /** The key is new (or expired): run the request, then complete or release. */
  | { kind: 'claimed'; held: HeldKey }
  /** The same request already completed: answer with its response. */
  | { kind: 'replay'; response: StoredResponse }
  /** The same request is still running, since `startedAt`. */
  | { kind: 'in_progress'; startedAt: Date }
  /** The key was used for a different request. */
  | { kind: 'mismatch' };

/**
 * Idempotency keys of token writes, in `api_idempotency_keys`. A key belongs
 * to one caller (an OAuth app for one user, or a personal token), so callers
 * cannot see or block each other's keys.
 */
@Injectable()
export class IdempotencyStore {
  private readonly logger = new Logger(IdempotencyStore.name);

  constructor(
    @InjectRepository(IdempotencyKey)
    private readonly keys: Repository<IdempotencyKey>,
  ) {}

  async claim(
    userId: string,
    caller: string,
    key: string,
    fingerprint: string,
  ): Promise<IdempotencyClaim> {
    // A row deleted by the cleanup between the two statements is retried once.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const claimId = await this.tryInsert(userId, caller, key, fingerprint);
      if (claimId !== null) {
        return { kind: 'claimed', held: { caller, key, claimId } };
      }

      const row = await this.keys.findOneBy({ caller, key });
      if (!row) {
        continue;
      }
      if (row.fingerprint !== fingerprint) {
        return { kind: 'mismatch' };
      }
      if (row.status === 'in_progress' || row.responseStatus === null) {
        return { kind: 'in_progress', startedAt: row.createdAt };
      }
      return {
        kind: 'replay',
        response: {
          status: row.responseStatus,
          body:
            row.responseBody === null
              ? undefined
              : (JSON.parse(row.responseBody) as unknown),
        },
      };
    }
    return { kind: 'in_progress', startedAt: new Date() };
  }

  /**
   * Stores the response of a held key, for its retries. Does nothing if
   * another request has taken the key over.
   */
  async complete(held: HeldKey, response: StoredResponse): Promise<void> {
    const { caller, key, claimId } = held;
    await this.keys.update(
      { caller, key, claimId },
      {
        status: 'completed',
        responseStatus: response.status,
        responseBody:
          response.body === undefined ? null : JSON.stringify(response.body),
      },
    );
  }

  /**
   * Gives a held key back, so that a retry runs the request again. Does
   * nothing if another request has taken the key over.
   */
  async release({ caller, key, claimId }: HeldKey): Promise<void> {
    await this.keys.delete({ caller, key, claimId, status: 'in_progress' });
  }

  @Cron(CronExpression.EVERY_HOUR, { name: 'idempotency-keys-cleanup' })
  async deleteExpired(): Promise<void> {
    const { affected } = await this.keys.delete({
      createdAt: LessThan(
        new Date(Date.now() - IDEMPOTENCY_KEY_TTL_HOURS * 60 * 60_000),
      ),
    });
    if (affected) {
      this.logger.log(`Deleted ${affected} expired idempotency keys`);
    }
  }

  /**
   * Inserts the key, or takes over a row that has expired or whose request
   * stopped without finishing. Returns the new claim id, or null if another
   * request holds the key.
   *
   * This is raw SQL because it must be one atomic statement, and TypeORM's
   * upsert cannot set a column to an expression such as `gen_random_uuid()` on
   * conflict, nor return nothing when the row is held by another request.
   */
  private async tryInsert(
    userId: string,
    caller: string,
    key: string,
    fingerprint: string,
  ): Promise<string | null> {
    const rows: { claim_id: string }[] = await this.keys.query(
      `INSERT INTO "api_idempotency_keys"
              ("caller", "key", "user_id", "fingerprint", "status")
       VALUES ($1, $2, $3, $4, 'in_progress')
       ON CONFLICT ("caller", "key") DO UPDATE
          SET "user_id" = EXCLUDED."user_id",
              "fingerprint" = EXCLUDED."fingerprint",
              "status" = 'in_progress',
              "claim_id" = gen_random_uuid(),
              "response_status" = NULL,
              "response_body" = NULL,
              "created_at" = now()
        WHERE "api_idempotency_keys"."created_at"
                < now() - make_interval(hours => $5)
           OR ("api_idempotency_keys"."status" = 'in_progress'
               AND "api_idempotency_keys"."fingerprint" = EXCLUDED."fingerprint"
               AND "api_idempotency_keys"."created_at"
                     < now() - make_interval(mins => $6))
       RETURNING "claim_id"`,
      [
        caller,
        key,
        userId,
        fingerprint,
        IDEMPOTENCY_KEY_TTL_HOURS,
        IDEMPOTENCY_STALE_AFTER_MINUTES,
      ],
    );
    return rows[0]?.claim_id ?? null;
  }
}
