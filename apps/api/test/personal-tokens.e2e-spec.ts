import { BadRequestException } from '@nestjs/common';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { DataSource } from 'typeorm';
import { PersonalTokenVerifier } from '../src/auth/personal-token.verifier';
import { PersonalTokensService } from '../src/features/personal-tokens/personal-tokens.service';

/**
 * Behaviour that depends on PostgreSQL itself: the atomic token cap and the
 * rate-limit windows. Needs a migrated database (`DATABASE_*` variables).
 */
describe('Personal tokens on PostgreSQL', () => {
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
    }).initialize();
    pool = new Pool({ ...connection, user: process.env.DATABASE_USERNAME });
  });

  afterAll(async () => {
    await pool.end();
    await dataSource.destroy();
  });

  const insertToken = async () => {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO "apikey" ("id", "configId", "name", "referenceId", "key",
                             "enabled", "createdAt", "updatedAt", "expiresAt")
       VALUES ($1, 'default', 'Test', $2, $1, true, now(), now(),
               now() + interval '7 days')`,
      [id, userId],
    );
    return id;
  };

  beforeEach(async () => {
    userId = randomUUID();
    await pool.query(
      `INSERT INTO "users" ("id", "email", "name") VALUES ($1, $2, 'Test')`,
      [userId, `${userId}@example.test`],
    );
  });

  afterEach(async () => {
    await pool.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);
  });

  it('gives the last free slot to one of several concurrent requests', async () => {
    for (let i = 0; i < 19; i += 1) await insertToken();
    const createApiKey = async () => ({ id: await insertToken(), key: 'k' });
    const service = new PersonalTokensService(
      { instance: { api: { createApiKey } } } as unknown as AuthService,
      dataSource,
    );

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        service.create(userId, {
          name: 'Last one',
          scopes: ['accounts:read'],
          expiresInDays: 7,
        }),
      ),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toBeInstanceOf(BadRequestException);
      }
    }
    await expect(service.findAll(userId)).resolves.toHaveLength(20);
  });

  describe('rate limit', () => {
    let keyId: string;
    let verifier: PersonalTokenVerifier;

    beforeEach(async () => {
      keyId = await insertToken();
      const verifyApiKey = async () => ({
        valid: true,
        key: { id: keyId, referenceId: userId, permissions: null },
      });
      verifier = new PersonalTokenVerifier(
        { instance: { api: { verifyApiKey } } } as unknown as AuthService,
        dataSource,
      );
    });

    /** Moves the window into the past, as if time had gone by. */
    const passTime = (seconds: number) =>
      pool.query(
        `UPDATE "personal_token_rate_limits"
            SET "windowStart" = "windowStart" - $2 * interval '1 second'
          WHERE "keyId" = $1`,
        [keyId, seconds],
      );

    it('never limits one request every two seconds', async () => {
      for (let i = 0; i < 300; i += 1) {
        expect((await verifier.verify('t')).status).toBe('valid');
        await passTime(2);
      }
    });

    it('limits a burst at 120 until the window ends', async () => {
      const burst = await Promise.all(
        Array.from({ length: 130 }, () => verifier.verify('t')),
      );
      expect(burst.filter((r) => r.status === 'valid')).toHaveLength(120);

      await passTime(20);
      const refused = await verifier.verify('t');
      expect(refused).toMatchObject({ status: 'rate_limited' });
      const { retryAfterSeconds } = refused as { retryAfterSeconds: number };
      expect(retryAfterSeconds).toBeGreaterThan(30);
      expect(retryAfterSeconds).toBeLessThanOrEqual(40);

      await passTime(40);
      expect((await verifier.verify('t')).status).toBe('valid');
    });
  });
});
