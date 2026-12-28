import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Saves existing currency codes in upper case, as the API now does for new
 * ones.
 */
export class UpperCaseCurrencyCodes1797900000000 implements MigrationInterface {
  name = 'UpperCaseCurrencyCodes1797900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['accounts', 'budgets', 'regular_payments']) {
      await this.upperCase(queryRunner, table, 'currency');
    }
    await this.upperCase(queryRunner, 'users', 'default_currency');
    await this.upperCase(queryRunner, 'users', 'preferred_currencies');

    // This trigger would treat the new code as an edit: it would drop pending
    // category suggestions and ask the decision service for new ones.
    await queryRunner.query(
      `ALTER TABLE "transactions" DISABLE TRIGGER "classification_transaction_revision"`,
    );
    await this.upperCase(queryRunner, 'transactions', 'currency');
    await queryRunner.query(
      `ALTER TABLE "transactions" ENABLE TRIGGER "classification_transaction_revision"`,
    );
  }

  public async down(): Promise<void> {
    // The original case isn't kept, so there is nothing to restore.
  }

  private async upperCase(
    queryRunner: QueryRunner,
    table: string,
    column: string,
  ): Promise<void> {
    await queryRunner.query(
      `UPDATE "${table}" SET "${column}" = upper("${column}") WHERE "${column}" <> upper("${column}")`,
    );
  }
}
