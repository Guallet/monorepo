import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OAuthAppUsage } from './entities/oauth-app-usage.entity';

/** How often "last used" is written for one connection, at most. */
export const APP_USAGE_WRITE_INTERVAL_MS = 5 * 60_000;

/** Entries kept in memory before the oldest are dropped. */
const MAX_TRACKED = 10_000;

/** The consent a request used, and whose it is. */
export interface AppUse {
  consentId: string;
  userId: string;
  clientId: string;
}

/**
 * Records when an OAuth app last used a user's access, for "last used" in
 * Connected apps. Both the API and the MCP endpoints call it after a token is
 * accepted.
 *
 * A busy app must not write on every request, so each API instance writes at
 * most once every five minutes per consent. A user who disconnects an app and
 * connects it again gives a new consent, so its first use is always written,
 * whichever instance handles it. Writes never delay or fail the request.
 */
@Injectable()
export class OAuthAppUsageRecorder {
  private readonly logger = new Logger(OAuthAppUsageRecorder.name);
  private readonly lastWrites = new Map<string, number>();

  constructor(
    @InjectRepository(OAuthAppUsage)
    private readonly usage: Repository<OAuthAppUsage>,
  ) {}

  record({ consentId, userId, clientId }: AppUse, now = Date.now()): void {
    const last = this.lastWrites.get(consentId);
    if (last !== undefined && now - last < APP_USAGE_WRITE_INTERVAL_MS) {
      return;
    }
    this.remember(consentId, now);

    this.usage
      .upsert({ userId, clientId, lastUsedAt: new Date(now) }, [
        'userId',
        'clientId',
      ])
      .catch((error: unknown) => {
        // Try again on the next request rather than in five minutes.
        this.lastWrites.delete(consentId);
        this.logger.warn(
          `Could not record app usage: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  }

  private remember(consentId: string, now: number): void {
    // Re-insert so that the map's order is the order of the last write.
    this.lastWrites.delete(consentId);
    this.lastWrites.set(consentId, now);
    if (this.lastWrites.size > MAX_TRACKED) {
      const oldest = this.lastWrites.keys().next().value;
      if (oldest !== undefined) {
        this.lastWrites.delete(oldest);
      }
    }
  }
}
