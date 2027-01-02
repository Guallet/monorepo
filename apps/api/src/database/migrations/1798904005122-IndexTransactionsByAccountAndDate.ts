import { MigrationInterface, QueryRunner } from 'typeorm';

export class IndexTransactionsByAccountAndDate1798904005122 implements MigrationInterface {
  name = 'IndexTransactionsByAccountAndDate1798904005122';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // First, because dropping an index also blocks reads until the end.
    await queryRunner.query(
      `CREATE INDEX "IDX_da2770eb9a35f7ad1fdaf64601" ON "transactions"  ("accountId", "date") `,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_26d8aec71ae9efbe468043cd2b"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // First, because dropping an index also blocks reads until the end.
    await queryRunner.query(
      `CREATE INDEX "IDX_26d8aec71ae9efbe468043cd2b" ON "transactions" USING btree ("accountId") `,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_da2770eb9a35f7ad1fdaf64601"`,
    );
  }
}
