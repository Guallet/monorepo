import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { ApiScope } from 'src/auth/api-scopes';
import { ApiKey } from 'src/auth/entities/api-key.entity';
import {
  MAX_PERSONAL_TOKENS_PER_USER,
  PERSONAL_TOKEN_PERMISSION_KEY,
  type PersonalTokenExpiryDays,
} from 'src/auth/personal-access-tokens';
import { withOwnerLock } from 'src/database/owner-lock';
import {
  DataSource,
  EntityManager,
  IsNull,
  MoreThan,
  Repository,
} from 'typeorm';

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

interface CreatedApiKey {
  id: string;
  key: string;
  start: string | null;
  createdAt: Date;
  expiresAt: Date;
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
 * generates and hashes them; reads and revocations use a repository on
 * its `apikey` table, always scoped by the owner (`referenceId`).
 */
@Injectable()
export class PersonalTokensService {
  constructor(
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
    @InjectRepository(ApiKey)
    private readonly apiKeys: Repository<ApiKey>,
  ) {}

  async findAll(userId: string): Promise<PersonalTokenRecord[]> {
    const keys = await this.apiKeys.find({
      where: { referenceId: userId },
      order: { createdAt: 'DESC' },
    });
    return keys.map(toRecord);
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

    // Built from the result: a failed read here would lose the secret of a
    // token that already works.
    return {
      record: {
        id: created.id,
        name: request.name,
        start: created.start ?? '',
        scopes: request.scopes,
        createdAt: new Date(created.createdAt),
        expiresAt: new Date(created.expiresAt),
        lastUsedAt: null,
      },
      token: created.key,
    };
  }

  /** Deletes the token; it stops working at once. */
  async revoke(userId: string, id: string): Promise<void> {
    const { affected } = await this.apiKeys.delete({
      id,
      referenceId: userId,
    });
    if (!affected) {
      throw new NotFoundException('Personal access token not found');
    }
  }

  private async assertBelowLimit(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const count = await manager.getRepository(ApiKey).countBy([
      { referenceId: userId, expiresAt: IsNull() },
      { referenceId: userId, expiresAt: MoreThan(new Date()) },
    ]);
    if (count >= MAX_PERSONAL_TOKENS_PER_USER) {
      throw new BadRequestException(
        `You can have at most ${MAX_PERSONAL_TOKENS_PER_USER} active personal access tokens. Revoke one first.`,
      );
    }
  }
}

const toRecord = (row: ApiKey): PersonalTokenRecord => ({
  id: row.id,
  name: row.name ?? '',
  start: row.start ?? '',
  scopes: parseScopes(row.permissions),
  createdAt: row.createdAt,
  // Tokens are always created with an expiry.
  expiresAt: row.expiresAt ?? row.createdAt,
  lastUsedAt: row.lastRequest,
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
