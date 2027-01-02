import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Saves the currency of each saving goal. Until now, the apps showed the
 * currency of the first linked account, or the user's default one without
 * accounts, so existing goals keep that one.
 */
export class AddSavingGoalCurrency1798700000000 implements MigrationInterface {
  name = 'AddSavingGoalCurrency1798700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saving_goals" ADD "currency" character varying`,
    );
    // The same order as in the list of accounts. Goals keep their account ids
    // as text, separated by commas. Older ones can have them in upper case,
    // which the API would not find.
    //
    // One UPDATE: goals of users deleted long ago can remain, and PostgreSQL
    // checks their foreign key if a transaction changes the same row twice.
    await queryRunner.query(`
      UPDATE "saving_goals" "goal" SET
      "accounts" = lower("goal"."accounts"),
      "currency" = coalesce((
        SELECT upper("account"."currency") FROM "accounts" "account"
        WHERE "account"."user_id" = "goal"."userId"
          AND "account"."deleted_at" IS NULL
          AND "account"."id"::text = ANY(string_to_array(lower("goal"."accounts"), ','))
        ORDER BY "account"."created_at", "account"."id"
        LIMIT 1
      ), (
        SELECT upper("user"."default_currency") FROM "users" "user"
        WHERE "user"."id" = "goal"."userId"
          AND "user"."default_currency" ~ '^[A-Za-z]{3}$'
      ), 'GBP')
    `);
    await queryRunner.query(
      `ALTER TABLE "saving_goals" ALTER COLUMN "currency" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saving_goals" DROP COLUMN "currency"`,
    );
  }
}
