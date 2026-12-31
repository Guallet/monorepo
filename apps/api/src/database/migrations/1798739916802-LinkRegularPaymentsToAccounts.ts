import { MigrationInterface, QueryRunner } from 'typeorm';

export class LinkRegularPaymentsToAccounts1798739916802 implements MigrationInterface {
  name = 'LinkRegularPaymentsToAccounts1798739916802';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "regular_payments" ADD "accountId" uuid`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_39b36ba16383d062b338db81ea" ON "regular_payments"  ("accountId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "regular_payments" ADD CONSTRAINT "FK_39b36ba16383d062b338db81ea5" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "regular_payments" DROP CONSTRAINT "FK_39b36ba16383d062b338db81ea5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_39b36ba16383d062b338db81ea"`,
    );
    await queryRunner.query(
      `ALTER TABLE "regular_payments" DROP COLUMN "accountId"`,
    );
  }
}
