import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Two tables for apps that call the API with tokens:
 *
 * - `api_idempotency_keys` stores the response to a token write sent with an
 *   `Idempotency-Key` header, so a retry gets the same response instead of
 *   repeating the write. Rows are deleted after 24 hours.
 * - `oauth_app_usage` records when an OAuth app last used a user's access,
 *   shown as "last used" in Connected apps.
 */
export class AddIdempotencyKeysAndAppUsage1797700000000 implements MigrationInterface {
  name = 'AddIdempotencyKeysAndAppUsage1797700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "api_idempotency_keys" (
        "caller" text NOT NULL,
        "key" text NOT NULL,
        "user_id" text NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE,
        "fingerprint" text NOT NULL,
        "status" text NOT NULL,
        "claim_id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "response_status" integer,
        "response_body" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_api_idempotency_keys" PRIMARY KEY ("caller", "key"),
        CONSTRAINT "CHK_api_idempotency_keys_status"
          CHECK ("status" IN ('in_progress', 'completed'))
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_api_idempotency_keys_created_at" ON "api_idempotency_keys" ("created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_api_idempotency_keys_user_id" ON "api_idempotency_keys" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauth_app_usage" (
        "user_id" text NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE,
        "client_id" text NOT NULL REFERENCES "oauthClient" ("clientId") ON DELETE CASCADE,
        "last_used_at" timestamptz NOT NULL,
        CONSTRAINT "PK_oauth_app_usage" PRIMARY KEY ("user_id", "client_id")
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_oauth_app_usage_client_id" ON "oauth_app_usage" ("client_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "oauth_app_usage"`);
    await queryRunner.query(`DROP TABLE "api_idempotency_keys"`);
  }
}
