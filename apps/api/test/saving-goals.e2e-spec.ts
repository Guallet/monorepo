import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { User } from '../src/features/users/entities/user.entity';
import { SavingGoalDto } from '../src/features/saving-goals/dto/saving-goal.dto';
import { SavingGoal } from '../src/features/saving-goals/entities/saving-goal.entity';
import { SavingGoalsService } from '../src/features/saving-goals/saving-goals.service';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Saving goals on PostgreSQL', () => {
  let dataSource: DataSource;
  let service: SavingGoalsService;
  const userId = randomUUID();
  const otherUserId = randomUUID();

  const create = (targetAmount: number, accounts: string[] = [randomUUID()]) =>
    service.create({
      userId,
      request: {
        name: 'Holiday',
        targetAmount,
        targetDate: '2030-01-31',
        accounts,
      },
    });
  const read = async (id: string) =>
    SavingGoalDto.fromDomain(
      await service.findByIdForUser({ id, userId }),
      await service.findUserAccounts(userId),
    );
  const createAccount = async (owner: string, balance: number) => {
    const { id } = await dataSource.getRepository(Account).save({
      user_id: owner,
      name: 'Savings',
      balance,
      currency: 'GBP',
    });
    return id;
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
        SavingGoal,
        Transaction,
        User,
      ],
    }).initialize();
    service = new SavingGoalsService(
      dataSource.getRepository(SavingGoal),
      dataSource.getRepository(Account),
    );
    await dataSource.getRepository(User).insert(
      [userId, otherUserId].map((id) => ({
        id,
        email: `${id}@example.test`,
        name: 'Test',
      })),
    );
  });

  afterAll(async () => {
    await dataSource.getRepository(SavingGoal).delete({ userId });
    for (const id of [userId, otherUserId]) {
      await dataSource.getRepository(Account).delete({ user_id: id });
      await dataSource.getRepository(User).delete({ id });
    }
    await dataSource.destroy();
  });

  it('stores a target with decimals', async () => {
    const { id } = await create(99.5);

    expect(await read(id)).toMatchObject({
      targetAmount: 99.5,
      remainingAmount: 99.5,
    });
  });

  it("adds the linked balances, but never another user's", async () => {
    const { id } = await create(1000, [
      await createAccount(userId, 100.1),
      await createAccount(userId, 200.2),
      await createAccount(otherUserId, 500),
    ]);

    expect(await read(id)).toMatchObject({
      currentAmount: 300.3,
      remainingAmount: 699.7,
    });
  });

  it('saves a changed target and date, and keeps what was not sent', async () => {
    const { id } = await create(100);

    await service.update({
      savingGoalId: id,
      userId,
      request: { targetAmount: 250.75, targetDate: '2031-06-30' },
    });
    await service.update({
      savingGoalId: id,
      userId,
      request: { name: 'Trip' },
    });

    const goal = await read(id);
    expect(goal).toMatchObject({ name: 'Trip', targetAmount: 250.75 });
    expect(goal.targetDate?.getFullYear()).toBe(2031);
  });

  it('removes the date when it is sent as null', async () => {
    const { id } = await create(100);

    await service.update({
      savingGoalId: id,
      userId,
      request: { targetDate: null },
    });

    expect((await read(id)).targetDate).toBeNull();
  });
});
