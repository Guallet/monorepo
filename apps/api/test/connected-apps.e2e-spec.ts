import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { OAuthClientResource } from '../src/auth/entities/oauth-client-resource.entity';
import { OAuthAppUsage } from '../src/auth/entities/oauth-app-usage.entity';
import { OAuthClient } from '../src/auth/entities/oauth-client.entity';
import { OAuthConsent } from '../src/auth/entities/oauth-consent.entity';
import {
  OAuthAccessToken,
  OAuthRefreshToken,
} from '../src/auth/entities/oauth-token.entities';
import { OAuthAppUsageRecorder } from '../src/auth/oauth-app-usage.recorder';
import type { AppConfig } from '../src/configuration';
import { ConnectedAppsService } from '../src/features/connected-apps/connected-apps.service';
import { User } from '../src/features/users/entities/user.entity';

const API = 'https://api.example.test/connected-apps-e2e';

/**
 * Reads and deletes in Better Auth's OAuth tables. Needs a migrated database
 * (`DATABASE_*` variables).
 */
describe('ConnectedAppsService on PostgreSQL', () => {
  let dataSource: DataSource;
  let service: ConnectedAppsService;
  let userId: string;
  let otherUserId: string;
  let clientId: string;

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [
        OAuthAccessToken,
        OAuthAppUsage,
        OAuthClient,
        OAuthClientResource,
        OAuthConsent,
        OAuthRefreshToken,
        User,
      ],
    }).initialize();
    service = new ConnectedAppsService(dataSource, {
      get: () => ({ oauth: { apiResourceUrl: API } }),
    } as unknown as ConfigService<AppConfig>);
  });

  afterAll(() => dataSource.destroy());

  const insertUser = async (name: string) => {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "name") VALUES ($1, $2, $3)`,
      [id, `${id}@example.test`, name],
    );
    return id;
  };

  /** A consent with a refresh token and an opaque access token. */
  const connect = async (user: string) => {
    await dataSource.query(
      `INSERT INTO "oauthConsent"
              ("id", "clientId", "userId", "scopes", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, '["accounts:read"]', now(), now())`,
      [randomUUID(), clientId, user],
    );
    for (const table of ['oauthRefreshToken', 'oauthAccessToken']) {
      await dataSource.query(
        `INSERT INTO "${table}"
                ("id", "token", "clientId", "userId", "scopes", "expiresAt", "createdAt")
         VALUES ($1, $1, $2, $3, '[]', now() + interval '1 day', now())`,
        [randomUUID(), clientId, user],
      );
    }
  };

  beforeEach(async () => {
    userId = await insertUser('Ada');
    otherUserId = await insertUser('Grace');
    clientId = randomUUID();
    await dataSource.query(
      `INSERT INTO "oauthResource" ("id", "identifier", "name", "createdAt", "updatedAt")
       VALUES ($1, $1, 'Test', now(), now())`,
      [API],
    );
    await dataSource.query(
      `INSERT INTO "oauthClient" ("id", "clientId", "name", "redirectUris", "userId")
       VALUES ($1, $1, 'Budget sync', '["https://app.example.test/cb"]', $2)`,
      [clientId, otherUserId],
    );
    await dataSource.query(
      `INSERT INTO "oauthClientResource" ("id", "clientId", "resourceId")
       VALUES ($1, $1, $2)`,
      [clientId, API],
    );
    await connect(userId);
    await connect(otherUserId);
  });

  afterEach(async () => {
    await dataSource.getRepository(OAuthClient).delete({ clientId });
    await dataSource.query(`DELETE FROM "users" WHERE "id" IN ($1, $2)`, [
      userId,
      otherUserId,
    ]);
    await dataSource.query(`DELETE FROM "oauthResource" WHERE "id" = $1`, [
      API,
    ]);
  });

  it('lists the user’s own app with its creator and linked resource', async () => {
    await expect(service.findAll(userId)).resolves.toEqual([
      expect.objectContaining({
        clientId,
        name: 'Budget sync',
        createdBy: 'Grace',
        redirectHosts: ['app.example.test'],
        scopes: ['accounts:read'],
        resources: ['api'],
        grantedAt: expect.any(Date) as Date,
      }),
    ]);
    await expect(service.findAll(randomUUID())).resolves.toEqual([]);
  });

  it('describes an app, unless it is disabled', async () => {
    await expect(service.findAppInfo(clientId)).resolves.toMatchObject({
      name: 'Budget sync',
      createdBy: 'Grace',
      userRegistered: true,
    });

    const clients = dataSource.getRepository(OAuthClient);
    await clients.update({ clientId }, { userId: null });
    await expect(service.findAppInfo(clientId)).resolves.toMatchObject({
      createdBy: null,
      userRegistered: false,
    });

    await clients.update({ clientId }, { disabled: true });
    await expect(service.findAppInfo(clientId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('deletes the consent and tokens of that user only', async () => {
    await service.revoke(userId, clientId);

    for (const entity of [OAuthConsent, OAuthRefreshToken, OAuthAccessToken]) {
      const rows = await dataSource.getRepository(entity).findBy({ clientId });
      expect(rows.map((row) => row.userId)).toEqual([otherUserId]);
    }
    await expect(service.revoke(userId, clientId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('shows one use after disconnecting and connecting again', async () => {
    const usage = dataSource.getRepository(OAuthAppUsage);
    const consents = dataSource.getRepository(OAuthConsent);
    // Another instance holds its own recorder; both share the database.
    const recorder = new OAuthAppUsageRecorder(usage);
    const use = async (now: number) => {
      const consent = await consents.findOneByOrFail({ userId, clientId });
      recorder.record({ consentId: consent.id, userId, clientId }, now);
    };
    const lastUsedAt = async () =>
      (await service.findAll(userId))[0]?.lastUsedAt?.getTime() ?? null;

    const first = Date.now() + 1_000;
    await use(first);
    await vi.waitFor(async () => expect(await lastUsedAt()).toBe(first));

    await service.revoke(userId, clientId);
    await expect(usage.countBy({ userId, clientId })).resolves.toBe(0);
    await connect(userId);
    await expect(lastUsedAt()).resolves.toBeNull();

    await use(first + 1_000);
    await vi.waitFor(async () =>
      expect(await lastUsedAt()).toBe(first + 1_000),
    );
  });
});
