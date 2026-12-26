import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Better Auth `api-key` plugin schema, used for personal access tokens.
 * Generated with the Better Auth CLI against a database at the previous
 * migration. Tokens only ever belong to a user, so `referenceId` also gets a
 * foreign key: deleting a user deletes their tokens.
 *
 * `personal_token_rate_limits` is this API's own request counter per token.
 */
export class AddPersonalAccessTokens1797600000000 implements MigrationInterface {
  name = 'AddPersonalAccessTokens1797600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "apikey" ("id" text not null primary key, "configId" text not null, "name" text, "start" text, "referenceId" text not null references "users" ("id") on delete cascade, "prefix" text, "key" text not null, "refillInterval" integer, "refillAmount" integer, "lastRefillAt" timestamptz, "enabled" boolean, "rateLimitEnabled" boolean, "rateLimitTimeWindow" integer, "rateLimitMax" integer, "requestCount" integer, "remaining" integer, "lastRequest" timestamptz, "expiresAt" timestamptz, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, "permissions" text, "metadata" text)`,
    );
    await queryRunner.query(
      `CREATE INDEX "apikey_configId_idx" on "apikey" ("configId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "apikey_referenceId_idx" on "apikey" ("referenceId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "apikey_key_idx" on "apikey" ("key")`,
    );
    await queryRunner.query(
      `CREATE TABLE "personal_token_rate_limits" ("keyId" text NOT NULL PRIMARY KEY REFERENCES "apikey" ("id") ON DELETE CASCADE, "windowStart" timestamptz NOT NULL, "requestCount" integer NOT NULL)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "personal_token_rate_limits"`);
    await queryRunner.query(`DROP TABLE "apikey"`);
  }
}
