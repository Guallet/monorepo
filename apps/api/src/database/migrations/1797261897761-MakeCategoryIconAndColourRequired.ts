import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeCategoryIconAndColourRequired1797261897761 implements MigrationInterface {
  name = 'MakeCategoryIconAndColourRequired1797261897761';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Backfill with what the apps already render for a missing value: the
    // fallback category icon and the importer's default colour.
    await queryRunner.query(
      `UPDATE "categories" SET "icon" = 'IconQuestionMark' WHERE "icon" IS NULL`,
    );
    await queryRunner.query(
      `UPDATE "categories" SET "colour" = '#999999' WHERE "colour" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" ALTER COLUMN "icon" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" ALTER COLUMN "colour" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "categories" ALTER COLUMN "colour" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" ALTER COLUMN "icon" DROP NOT NULL`,
    );
  }
}
