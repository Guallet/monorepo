import type { ConfigService } from '@nestjs/config';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AccessTokenVerifier } from '../src/auth/access-token.verifier';
import { OAuthClient } from '../src/auth/entities/oauth-client.entity';
import { OAuthConsent } from '../src/auth/entities/oauth-consent.entity';
import type { AppConfig } from '../src/configuration';
import { User } from '../src/features/users/entities/user.entity';

/**
 * The consent check that runs for every OAuth access token. Needs a migrated
 * database (`DATABASE_*` variables).
 */
describe('AccessTokenVerifier.findConsent on PostgreSQL', () => {
  let dataSource: DataSource;
  let verifier: AccessTokenVerifier;
  let userId: string;
  let clientId: string;

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [OAuthClient, OAuthConsent, User],
    }).initialize();
    verifier = new AccessTokenVerifier(
      {} as AuthService,
      dataSource.getRepository(OAuthConsent),
      { get: () => undefined } as unknown as ConfigService<AppConfig>,
    );
  });

  afterAll(() => dataSource.destroy());

  beforeEach(async () => {
    userId = randomUUID();
    clientId = randomUUID();
    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "name") VALUES ($1, $2, 'Test')`,
      [userId, `${userId}@example.test`],
    );
    await dataSource.query(
      `INSERT INTO "oauthClient" ("id", "clientId", "redirectUris")
       VALUES ($1, $1, '[]')`,
      [clientId],
    );
    await dataSource.query(
      `INSERT INTO "oauthConsent"
              ("id", "clientId", "userId", "scopes", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, '["openid", "accounts:read"]', now(), now())`,
      [randomUUID(), clientId, userId],
    );
  });

  afterEach(async () => {
    await dataSource.query(`DELETE FROM "oauthClient" WHERE "id" = $1`, [
      clientId,
    ]);
    await dataSource.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);
  });

  it('returns the email and only the scopes the consent holds', async () => {
    // A scope the user never approved is missing, so the guard answers 403.
    await expect(verifier.findConsent(userId, clientId)).resolves.toEqual({
      id: expect.any(String) as string,
      email: `${userId}@example.test`,
      scopes: ['openid', 'accounts:read'],
    });
  });

  it('accepts a client that is explicitly enabled', async () => {
    await dataSource
      .getRepository(OAuthClient)
      .update({ clientId }, { disabled: false });

    await expect(
      verifier.findConsent(userId, clientId),
    ).resolves.not.toBeNull();
  });

  it('returns null for a disabled client', async () => {
    await dataSource
      .getRepository(OAuthClient)
      .update({ clientId }, { disabled: true });

    await expect(verifier.findConsent(userId, clientId)).resolves.toBeNull();
  });

  it('returns null for another user, another client or no consent', async () => {
    await expect(
      verifier.findConsent(randomUUID(), clientId),
    ).resolves.toBeNull();
    await expect(
      verifier.findConsent(userId, randomUUID()),
    ).resolves.toBeNull();

    await dataSource.getRepository(OAuthConsent).delete({ userId, clientId });
    await expect(verifier.findConsent(userId, clientId)).resolves.toBeNull();
  });
});
