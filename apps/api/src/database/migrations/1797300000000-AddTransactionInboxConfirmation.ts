import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTransactionInboxConfirmation1797300000000 implements MigrationInterface {
  name = 'AddTransactionInboxConfirmation1797300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "inboxConfirmedAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "inboxConfirmedAt"`,
    );
  }
}
