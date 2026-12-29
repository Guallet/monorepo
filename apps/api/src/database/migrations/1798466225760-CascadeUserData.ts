import { MigrationInterface, QueryRunner } from 'typeorm';

/** Table and owner column. */
const OWNED_TABLES = [
  ['institutions', 'user_id'],
  ['budgets', 'user_id'],
  ['categories', 'user_id'],
  ['accounts', 'user_id'],
  ['ai_provider_connections', 'user_id'],
  ['ai_agents', 'user_id'],
  ['ai_chat_sessions', 'user_id'],
  ['ai_chat_messages', 'user_id'],
  ['notifications', 'user_id'],
  ['regular_payments', 'user_id'],
  ['categorization_rules', 'user_id'],
  ['saving_goals', 'userId'],
];

/** Index name, table and column. */
const INDEXES = [
  ['IDX_26d8aec71ae9efbe468043cd2b', 'transactions', 'accountId'],
  ['IDX_86e965e74f9cc66149cf6c90f6', 'transactions', 'categoryId'],
  ['IDX_3326d727f0d4050f3048485000', 'classification_work', 'transaction_id'],
  [
    'IDX_7da549a4be8215f670f49616b5',
    'transaction_suggestions',
    'transaction_id',
  ],
];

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
    for (const [name, table, column] of INDEXES) {
      await queryRunner.query(
        `CREATE INDEX "${name}" ON "${table}" ("${column}")`,
      );
    }
    for (const [table, column] of OWNED_TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "${table}_owner" FOREIGN KEY ("${column}") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION NOT VALID`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table] of OWNED_TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP CONSTRAINT "${table}_owner"`,
      );
    }
    for (const [name] of INDEXES) {
      await queryRunner.query(`DROP INDEX "public"."${name}"`);
    }
  }
}
