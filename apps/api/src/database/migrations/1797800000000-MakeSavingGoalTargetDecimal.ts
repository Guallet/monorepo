import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lets a saving goal's target have decimals, like the other money columns.
 * Reverting rounds the targets to whole numbers.
 */
export class MakeSavingGoalTargetDecimal1797800000000 implements MigrationInterface {
  name = 'MakeSavingGoalTargetDecimal1797800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saving_goals" ALTER COLUMN "target_amount" TYPE numeric`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saving_goals" ALTER COLUMN "target_amount" TYPE integer`,
    );
  }
}
