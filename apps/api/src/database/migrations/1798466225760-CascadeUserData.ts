import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Deletes a user's data with the user. The constraints are NOT VALID: they apply
 * to new rows and to every deletion, but don't check existing rows, which can
 * belong to users deleted before this migration. Those rows are left alone.
 *
 * The indexes keep the deletion from scanning whole tables for each row.
 */
export class CascadeUserData1798466225760 implements MigrationInterface {
  name = 'CascadeUserData1798466225760';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_26d8aec71ae9efbe468043cd2b" ON "transactions"  ("accountId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_86e965e74f9cc66149cf6c90f6" ON "transactions"  ("categoryId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3326d727f0d4050f3048485000" ON "classification_work"  ("transaction_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7da549a4be8215f670f49616b5" ON "transaction_suggestions"  ("transaction_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "institutions" ADD CONSTRAINT "institutions_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "budgets" ADD CONSTRAINT "budgets_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" ADD CONSTRAINT "categories_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD CONSTRAINT "accounts_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_provider_connections" ADD CONSTRAINT "ai_provider_connections_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_agents" ADD CONSTRAINT "ai_agents_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_chat_sessions" ADD CONSTRAINT "ai_chat_sessions_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_chat_messages" ADD CONSTRAINT "ai_chat_messages_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "notifications_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "regular_payments" ADD CONSTRAINT "regular_payments_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "categorization_rules" ADD CONSTRAINT "categorization_rules_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
    await queryRunner.query(
      `ALTER TABLE "saving_goals" ADD CONSTRAINT "saving_goals_owner" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saving_goals" DROP CONSTRAINT "saving_goals_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "categorization_rules" DROP CONSTRAINT "categorization_rules_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "regular_payments" DROP CONSTRAINT "regular_payments_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "notifications_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_chat_messages" DROP CONSTRAINT "ai_chat_messages_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_chat_sessions" DROP CONSTRAINT "ai_chat_sessions_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_agents" DROP CONSTRAINT "ai_agents_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_provider_connections" DROP CONSTRAINT "ai_provider_connections_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP CONSTRAINT "accounts_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" DROP CONSTRAINT "categories_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "budgets" DROP CONSTRAINT "budgets_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "institutions" DROP CONSTRAINT "institutions_owner"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7da549a4be8215f670f49616b5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3326d727f0d4050f3048485000"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_86e965e74f9cc66149cf6c90f6"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_26d8aec71ae9efbe468043cd2b"`,
    );
  }
}
