import { randomUUID } from 'node:crypto';
import { DataSource, In, type QueryRunner } from 'typeorm';
import { SeedInstitutions1798600000000 } from '../src/database/migrations/1798600000000-SeedInstitutions';
import { institutions } from '../src/database/seeds/1798600000000-institutions';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { User } from '../src/features/users/entities/user.entity';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Institutions seed on PostgreSQL', () => {
  const migration = new SeedInstitutions1798600000000();
  const [existing, added, used, usedByDeleted, sameName] = institutions.map(
    ([id]) => id,
  );
  const manual = randomUUID();
  const ids = [existing, added, used, usedByDeleted, sameName, manual];
  const seeded = new Set([existing, added, used, usedByDeleted, manual]);
  const userId = randomUUID();
  let dataSource: DataSource;
  let queryRunner: QueryRunner;

  const storedIds = async () => {
    const rows = await queryRunner.manager.find(Institution, {
      where: { id: In(ids) },
      withDeleted: true,
    });
    return new Set(rows.map(({ id }) => id));
  };

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [
        Account,
        Property,
        PropertyValuation,
        Budget,
        Category,
        Institution,
        Transaction,
        User,
      ],
    }).initialize();
    queryRunner = dataSource.createQueryRunner();
    // Rolled back at the end: the seed of the database stays as it was.
    await queryRunner.startTransaction();
    await migration.down(queryRunner);
    await queryRunner.manager.update(
      Account,
      { institutionId: In(ids) },
      { institutionId: null },
    );
    await queryRunner.manager.delete(Institution, { id: In(ids) });
  });

  afterAll(async () => {
    await queryRunner?.rollbackTransaction();
    await queryRunner?.release();
    await dataSource?.destroy();
  });

  it('removes only the unused rows it inserted when reverted', async () => {
    const { manager } = queryRunner;
    await manager.insert(Institution, { id: existing, name: randomUUID() });
    // Another shared institution has the name of a seed row, which is skipped.
    const [, name] = institutions.find(([id]) => id === sameName)!;
    await manager.insert(Institution, { id: manual, name: name.toUpperCase() });

    await migration.up(queryRunner);
    expect(await storedIds()).toEqual(seeded);

    await manager.insert(User, {
      id: userId,
      email: `${userId}@example.test`,
      name: 'Test',
    });
    const account = {
      user_id: userId,
      name: 'Current',
      balance: 0,
      currency: 'GBP',
    };
    await manager.insert(Account, { ...account, institutionId: used });
    await manager.insert(Account, {
      ...account,
      institutionId: usedByDeleted,
      deleted_at: new Date(),
    });

    await migration.down(queryRunner);
    expect(await storedIds()).toEqual(
      new Set([existing, used, usedByDeleted, manual]),
    );

    // The kept rows are still the migration's: it removes them once unused.
    await migration.up(queryRunner);
    expect(await storedIds()).toEqual(seeded);
    await manager.delete(Account, { user_id: userId });
    await migration.down(queryRunner);
    expect(await storedIds()).toEqual(new Set([existing, manual]));
  });
});
