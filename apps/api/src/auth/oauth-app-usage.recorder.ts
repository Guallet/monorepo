import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** How often "last used" is written for one app and user, at most. */
export const APP_USAGE_WRITE_INTERVAL_MS = 5 * 60_000;

/** Entries kept in memory before the oldest are dropped. */
const MAX_TRACKED = 10_000;

/**
 * Records when an OAuth app last used a user's access, for "last used" in
 * Connected apps. Both the API and the MCP endpoints call it after a token is
 * accepted.
 *
 * A busy app must not write on every request, so each API instance writes at
 * most once per app and user every five minutes, and the database skips the
 * update when another instance wrote recently. "Last used" is therefore
 * accurate to about five minutes. Writes never delay or fail the request.
 */
@Injectable()
export class OAuthAppUsageRecorder {
  private readonly logger = new Logger(OAuthAppUsageRecorder.name);
  private readonly lastWrites = new Map<string, number>();

  constructor(private readonly dataSource: DataSource) {}

  record(userId: string, clientId: string, now: number = Date.now()): void {
    const key = `${clientId}:${userId}`;
    const last = this.lastWrites.get(key);
    if (last !== undefined && now - last < APP_USAGE_WRITE_INTERVAL_MS) {
      return;
    }
    this.remember(key, now);

    this.dataSource
      .query(
        `INSERT INTO "oauth_app_usage" ("user_id", "client_id", "last_used_at")
         VALUES ($1, $2, now())
         ON CONFLICT ("user_id", "client_id") DO UPDATE
           SET "last_used_at" = EXCLUDED."last_used_at"
           WHERE "oauth_app_usage"."last_used_at"
                 < EXCLUDED."last_used_at" - $3::interval`,
        [userId, clientId, `${APP_USAGE_WRITE_INTERVAL_MS} milliseconds`],
      )
      .catch((error: unknown) => {
        // Try again on the next request rather than in five minutes.
        this.lastWrites.delete(key);
        this.logger.warn(
          `Could not record app usage: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  }

  private remember(key: string, now: number): void {
    // Re-insert so that the map's order is the order of the last write.
    this.lastWrites.delete(key);
    this.lastWrites.set(key, now);
    if (this.lastWrites.size > MAX_TRACKED) {
      const oldest = this.lastWrites.keys().next().value;
      if (oldest !== undefined) {
        this.lastWrites.delete(oldest);
      }
    }
  }
}
