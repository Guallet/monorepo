import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { DataSource } from 'typeorm';
import { OAuthClientResource } from '../src/auth/entities/oauth-client-resource.entity';
import { OAuthClient } from '../src/auth/entities/oauth-client.entity';
import type { AppConfig } from '../src/configuration';
import { User } from '../src/features/users/entities/user.entity';
import {
  DeveloperAppsService,
  MAX_DEVELOPER_APPS_PER_USER,
} from '../src/features/developer-apps/developer-apps.service';

const API = 'https://api.example.test/developer-apps-e2e';

/**
 * The atomic app limit and the reads of Better Auth's tables. Needs a migrated
 * database (`DATABASE_*` variables).
 */
describe('Developer apps on PostgreSQL', () => {
  const connection = {
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT),
    database: process.env.DATABASE_NAME,
    password: process.env.DATABASE_PASSWORD,
  };
  let dataSource: DataSource;
  /** Stands in for Better Auth, which writes through its own connections. */
  let pool: Pool;
  let userId: string;

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      ...connection,
      username: process.env.DATABASE_USERNAME,
      entities: [OAuthClient, OAuthClientResource, User],
    }).initialize();
    pool = new Pool({ ...connection, user: process.env.DATABASE_USERNAME });
  });

  afterAll(async () => {
    await pool.end();
    await dataSource.destroy();
  });

  const insertApp = async () => {
    const clientId = randomUUID();
    await pool.query(
      `INSERT INTO "oauthClient" ("id", "clientId", "name", "redirectUris",
                                  "userId", "createdAt", "updatedAt")
       VALUES ($1, $1, 'Test', '[]', $2, now(), now())`,
      [clientId, userId],
    );
    await pool.query(
      `INSERT INTO "oauthClientResource" ("id", "clientId", "resourceId", "createdAt")
       VALUES ($1, $1, $2, now())`,
      [clientId, API],
    );
    return clientId;
  };

  beforeEach(async () => {
    await pool.query(
      `INSERT INTO "oauthResource" ("id", "identifier", "name", "createdAt", "updatedAt")
       VALUES ($1, $1, 'Test', now(), now()) ON CONFLICT DO NOTHING`,
      [API],
    );
    userId = randomUUID();
    await pool.query(
      `INSERT INTO "users" ("id", "email", "name") VALUES ($1, $2, 'Test')`,
      [userId, `${userId}@example.test`],
    );
  });

  afterEach(async () => {
    await pool.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);
    await pool.query(`DELETE FROM "oauthResource" WHERE "identifier" = $1`, [
      API,
    ]);
  });

  it('gives the last free slot to one of several concurrent requests', async () => {
    for (let i = 1; i < MAX_DEVELOPER_APPS_PER_USER; i += 1) await insertApp();
    const adminCreateOAuthClient = async () => ({
      client_id: await insertApp(),
    });
    const service = new DeveloperAppsService(
      {
        instance: { api: { adminCreateOAuthClient } },
      } as unknown as AuthService,
      dataSource,
      {
        get: () => ({ oauth: { apiResourceUrl: API } }),
      } as unknown as ConfigService<AppConfig>,
    );

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        service.create(userId, new Headers(), {
          name: 'Last one',
          type: 'public',
          redirectUris: ['http://127.0.0.1/callback'],
        }),
      ),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toBeInstanceOf(BadRequestException);
      }
    }
    await expect(service.findAll(userId)).resolves.toHaveLength(
      MAX_DEVELOPER_APPS_PER_USER,
    );
  });

  it('reads and counts only the user’s own apps for this API', async () => {
    const clientId = await insertApp();
    // Linked to another resource: an MCP client, or an earlier API address.
    await pool.query(
      `INSERT INTO "oauthClient" ("id", "clientId", "redirectUris", "userId")
       VALUES ($1, $1, '[]', $2)`,
      [randomUUID(), userId],
    );
    const service = new DeveloperAppsService({} as AuthService, dataSource, {
      get: () => ({ oauth: { apiResourceUrl: API } }),
    } as unknown as ConfigService<AppConfig>);

    await expect(service.findAll(userId)).resolves.toEqual([
      expect.objectContaining({ clientId, name: 'Test', redirectUris: [] }),
    ]);
    await expect(service.findOne(userId, clientId)).resolves.toMatchObject({
      clientId,
    });
    await expect(
      service.findOne(randomUUID(), clientId),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findAll(randomUUID())).resolves.toEqual([]);
  });
});
