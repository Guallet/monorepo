import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';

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

/** What happened when a request tried to take its idempotency key. */
export type IdempotencyClaim =
  /** The key is new (or expired): run the request, then complete or release. */
  | { kind: 'claimed' }
  /** The same request already completed: answer with its response. */
  | { kind: 'replay'; response: StoredResponse }
  /** The same request is still running. */
  | { kind: 'in_progress' }
  /** The key was used for a different request. */
  | { kind: 'mismatch' };

interface KeyRow {
  fingerprint: string;
  status: 'in_progress' | 'completed';
  response_status: number | null;
  response_body: string | null;
}

/**
 * Idempotency keys of token writes, in `api_idempotency_keys`. A key belongs
 * to one caller (an OAuth app for one user, or a personal token), so callers
 * cannot see or block each other's keys.
 */
@Injectable()
export class IdempotencyStore {
  private readonly logger = new Logger(IdempotencyStore.name);

  constructor(private readonly dataSource: DataSource) {}

  async claim(
    userId: string,
    caller: string,
    key: string,
    fingerprint: string,
  ): Promise<IdempotencyClaim> {
    // A row deleted by the cleanup between the two statements is retried once.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (await this.tryInsert(userId, caller, key, fingerprint)) {
        return { kind: 'claimed' };
      }

      const rows: KeyRow[] = await this.dataSource.query(
        `SELECT "fingerprint", "status", "response_status", "response_body"
           FROM "api_idempotency_keys"
          WHERE "caller" = $1 AND "key" = $2`,
        [caller, key],
      );
      const row = rows[0];
      if (!row) {
        continue;
      }
      if (row.fingerprint !== fingerprint) {
        return { kind: 'mismatch' };
      }
      if (row.status === 'in_progress' || row.response_status === null) {
        return { kind: 'in_progress' };
      }
      return {
        kind: 'replay',
        response: {
          status: row.response_status,
          body:
            row.response_body === null
              ? undefined
              : (JSON.parse(row.response_body) as unknown),
        },
      };
    }
    return { kind: 'in_progress' };
  }

  /** Stores the response of a claimed key, for its retries. */
  async complete(
    caller: string,
    key: string,
    response: StoredResponse,
  ): Promise<void> {
    await this.dataSource.query(
      `UPDATE "api_idempotency_keys"
          SET "status" = 'completed', "response_status" = $3,
              "response_body" = $4
        WHERE "caller" = $1 AND "key" = $2`,
      [
        caller,
        key,
        response.status,
        response.body === undefined ? null : JSON.stringify(response.body),
      ],
    );
  }

  /** Gives a claimed key back, so that a retry runs the request again. */
  async release(caller: string, key: string): Promise<void> {
    await this.dataSource.query(
      `DELETE FROM "api_idempotency_keys"
        WHERE "caller" = $1 AND "key" = $2 AND "status" = 'in_progress'`,
      [caller, key],
    );
  }

  @Cron(CronExpression.EVERY_HOUR, { name: 'idempotency-keys-cleanup' })
  async deleteExpired(): Promise<void> {
    const [, deleted]: [unknown, number] = await this.dataSource.query(
      `DELETE FROM "api_idempotency_keys"
        WHERE "created_at" < now() - make_interval(hours => $1)`,
      [IDEMPOTENCY_KEY_TTL_HOURS],
    );
    if (deleted > 0) {
      this.logger.log(`Deleted ${deleted} expired idempotency keys`);
    }
  }

  /**
   * Inserts the key, or takes over a row that has expired or whose request
   * stopped without finishing. Returns whether this request now holds it.
   */
  private async tryInsert(
    userId: string,
    caller: string,
    key: string,
    fingerprint: string,
  ): Promise<boolean> {
    const rows: unknown[] = await this.dataSource.query(
      `INSERT INTO "api_idempotency_keys"
              ("caller", "key", "user_id", "fingerprint", "status")
       VALUES ($1, $2, $3, $4, 'in_progress')
       ON CONFLICT ("caller", "key") DO UPDATE
          SET "user_id" = EXCLUDED."user_id",
              "fingerprint" = EXCLUDED."fingerprint",
              "status" = 'in_progress',
              "response_status" = NULL,
              "response_body" = NULL,
              "created_at" = now()
        WHERE "api_idempotency_keys"."created_at"
                < now() - make_interval(hours => $5)
           OR ("api_idempotency_keys"."status" = 'in_progress'
               AND "api_idempotency_keys"."fingerprint" = EXCLUDED."fingerprint"
               AND "api_idempotency_keys"."created_at"
                     < now() - make_interval(mins => $6))
       RETURNING "key"`,
      [
        caller,
        key,
        userId,
        fingerprint,
        IDEMPOTENCY_KEY_TTL_HOURS,
        IDEMPOTENCY_STALE_AFTER_MINUTES,
      ],
    );
    return rows.length > 0;
  }
}
