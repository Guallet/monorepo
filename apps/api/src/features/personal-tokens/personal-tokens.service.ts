import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { DataSource, EntityManager } from 'typeorm';
import type { ApiScope } from 'src/auth/api-scopes';
import {
  MAX_PERSONAL_TOKENS_PER_USER,
  PERSONAL_TOKEN_PERMISSION_KEY,
  type PersonalTokenExpiryDays,
} from 'src/auth/personal-access-tokens';
import { withOwnerLock } from 'src/database/owner-lock';

export interface PersonalTokenRecord {
  id: string;
  name: string;
  start: string;
  scopes: ApiScope[];
  createdAt: Date;
  expiresAt: Date;
  lastUsedAt: Date | null;
}

export interface CreatePersonalTokenRequest {
  name: string;
  scopes: ApiScope[];
  expiresInDays: PersonalTokenExpiryDays;
}

interface ApiKeyRow {
  id: string;
  name: string | null;
  start: string | null;
  permissions: string | null;
  createdAt: Date;
  expiresAt: Date | null;
  lastRequest: Date | null;
}

interface CreatedApiKey {
  id: string;
  key: string;
}

interface ApiKeyApi {
  createApiKey: (input: {
    body: {
      userId: string;
      name: string;
      expiresIn: number;
      permissions: Record<string, string[]>;
    };
  }) => Promise<CreatedApiKey>;
}

const SECONDS_PER_DAY = 24 * 60 * 60;

/**
 * Manages a user's personal access tokens. Better Auth's `api-key` plugin
 * generates and hashes them; reads and revocations are queries on its
 * `apikey` table, always scoped by the owner (`referenceId`).
 */
@Injectable()
export class PersonalTokensService {
  constructor(
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(userId: string): Promise<PersonalTokenRecord[]> {
    const rows: ApiKeyRow[] = await this.dataSource.query(
      `SELECT "id", "name", "start", "permissions", "createdAt", "expiresAt",
              "lastRequest"
         FROM "apikey"
        WHERE "referenceId" = $1
        ORDER BY "createdAt" DESC`,
      [userId],
    );
    return rows.map(toRecord);
  }

  /** Creates a token and returns it with its secret, shown only this once. */
  async create(
    userId: string,
    request: CreatePersonalTokenRequest,
  ): Promise<{ record: PersonalTokenRecord; token: string }> {
    const api = this.authService.instance.api as unknown as ApiKeyApi;
    // A server-side call (no request or headers): the plugin accepts the
    // owner and permissions from the body. Clients cannot set permissions.
    const created = await withOwnerLock(
      this.dataSource,
      { resource: 'personal-tokens', ownerId: userId },
      async (manager) => {
        await this.assertBelowLimit(manager, userId);
        return api.createApiKey({
          body: {
            userId,
            name: request.name,
            expiresIn: request.expiresInDays * SECONDS_PER_DAY,
            permissions: { [PERSONAL_TOKEN_PERMISSION_KEY]: request.scopes },
          },
        });
      },
    );

    const record = await this.findOne(userId, created.id);
    return { record, token: created.key };
  }

  /** Deletes the token; it stops working at once. */
  async revoke(userId: string, id: string): Promise<void> {
    const [, affected]: [unknown, number] = await this.dataSource.query(
      `DELETE FROM "apikey" WHERE "id" = $1 AND "referenceId" = $2`,
      [id, userId],
    );
    if (!affected) {
      throw new NotFoundException('Personal access token not found');
    }
  }

  private async findOne(
    userId: string,
    id: string,
  ): Promise<PersonalTokenRecord> {
    const rows: ApiKeyRow[] = await this.dataSource.query(
      `SELECT "id", "name", "start", "permissions", "createdAt", "expiresAt",
              "lastRequest"
         FROM "apikey"
        WHERE "id" = $1 AND "referenceId" = $2`,
      [id, userId],
    );
    if (rows.length === 0) {
      throw new NotFoundException('Personal access token not found');
    }
    return toRecord(rows[0]);
  }

  private async assertBelowLimit(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const [{ count }]: { count: number }[] = await manager.query(
      `SELECT count(*)::int AS "count"
         FROM "apikey"
        WHERE "referenceId" = $1
          AND ("expiresAt" IS NULL OR "expiresAt" > now())`,
      [userId],
    );
    if (count >= MAX_PERSONAL_TOKENS_PER_USER) {
      throw new BadRequestException(
        `You can have at most ${MAX_PERSONAL_TOKENS_PER_USER} active personal access tokens. Revoke one first.`,
      );
    }
  }
}

const toRecord = (row: ApiKeyRow): PersonalTokenRecord => ({
  id: row.id,
  name: row.name ?? '',
  start: row.start ?? '',
  scopes: parseScopes(row.permissions),
  createdAt: new Date(row.createdAt),
  // Tokens are always created with an expiry.
  expiresAt: new Date(row.expiresAt ?? row.createdAt),
  lastUsedAt: row.lastRequest ? new Date(row.lastRequest) : null,
});

const parseScopes = (permissions: string | null): ApiScope[] => {
  if (!permissions) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(permissions);
    const scopes = (parsed as Record<string, unknown> | null)?.[
      PERSONAL_TOKEN_PERMISSION_KEY
    ];
    return Array.isArray(scopes) ? (scopes as ApiScope[]) : [];
  } catch {
    return [];
  }
};
