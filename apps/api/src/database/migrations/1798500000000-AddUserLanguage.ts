import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserLanguage1798500000000 implements MigrationInterface {
  name = 'AddUserLanguage1798500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD "language" text`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "language"`);
  }
}
