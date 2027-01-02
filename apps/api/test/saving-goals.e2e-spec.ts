import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AddSavingGoalCurrency1798700000000 } from '../src/database/migrations/1798700000000-AddSavingGoalCurrency';
import { AccountsService } from '../src/features/accounts/accounts.service';
import { UpdateAccountRequest } from '../src/features/accounts/dto/update-account-request.dto';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import type { InstitutionsService } from '../src/features/institutions/institutions.service';
import { BankConnection } from '../src/features/openbanking/entities/bank-connection.entity';
import { ConnectedAccount } from '../src/features/openbanking/entities/connected-account.entity';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { User } from '../src/features/users/entities/user.entity';
import { updateSyncedAccount } from '../src/features/openbanking/providers/update-synced-account';
import { SavingGoalDto } from '../src/features/saving-goals/dto/saving-goal.dto';
import { SavingGoal } from '../src/features/saving-goals/entities/saving-goal.entity';
import { SavingGoalsService } from '../src/features/saving-goals/saving-goals.service';
import { whileUserIsLocked } from './while-user-is-locked';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Saving goals on PostgreSQL', () => {
  let dataSource: DataSource;
  let service: SavingGoalsService;
  const userId = randomUUID();
  const otherUserId = randomUUID();

  const create = async (targetAmount: number, accounts?: string[]) =>
    service.create({
      userId,
      request: {
        name: 'Holiday',
        targetAmount,
        targetDate: '2030-01-31',
        accounts: accounts ?? [await createAccount(userId, 0)],
      },
    });
  const read = async (id: string) =>
    SavingGoalDto.fromDomain(
      await service.findByIdForUser({ id, userId }),
      await service.findUserAccounts(userId),
    );
  const createAccount = async (
    owner: string,
    balance: number,
    currency = 'GBP',
  ) => {
    const { id } = await dataSource.getRepository(Account).save({
      user_id: owner,
      name: 'Savings',
      balance,
      currency,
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
        BankConnection,
        ConnectedAccount,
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

  it('adds the linked balances', async () => {
    const { id } = await create(1000, [
      await createAccount(userId, 100.1),
      await createAccount(userId, 200.2),
    ]);

    expect(await read(id)).toMatchObject({
      currentAmount: 300.3,
      remainingAmount: 699.7,
    });
  });

  it("never counts another user's account linked before the check", async () => {
    const { id } = await create(1000, [await createAccount(userId, 100)]);
    const goals = dataSource.getRepository(SavingGoal);
    const goal = await goals.findOneByOrFail({ id });
    goal.accounts.push(await createAccount(otherUserId, 500));
    await goals.save(goal);

    expect(await read(id)).toMatchObject({ currentAmount: 100 });
  });

  it("refuses accounts that aren't the user's, and saves nothing", async () => {
    const own = await createAccount(userId, 100);
    const others = await createAccount(otherUserId, 500);
    const goal = await create(1000, [own]);
    const goals = dataSource.getRepository(SavingGoal);
    const before = await goals.findBy({ userId });

    for (const accounts of [[others], [own, others], [own, randomUUID()]]) {
      await expect(create(1000, accounts)).rejects.toThrow('Account not found');
      await expect(
        service.update({
          savingGoalId: goal.id,
          userId,
          request: { name: 'Trip', accounts },
        }),
      ).rejects.toThrow('Account not found');
    }

    expect(await goals.findBy({ userId })).toEqual(before);
  });

  it('refuses more accounts than a query has parameters', async () => {
    const accounts = Array.from({ length: 65_535 }, () => randomUUID());
    const { id } = await create(1000);

    await expect(create(1000, accounts)).rejects.toThrow('Account not found');
    await expect(
      service.update({ savingGoalId: id, userId, request: { accounts } }),
    ).rejects.toThrow('Account not found');
  });

  it('stores the currency, and refuses accounts in another one', async () => {
    const [pounds, euros] = [
      await createAccount(userId, 100),
      await createAccount(userId, 50, 'EUR'),
    ];
    const { id } = await create(1000, [euros]);
    expect(await read(id)).toMatchObject({
      currency: 'EUR',
      currentAmount: 50,
    });

    const error = "The linked accounts must use the goal's currency";
    await expect(create(1000, [pounds, euros])).rejects.toThrow(error);
    await expect(
      service.update({
        savingGoalId: id,
        userId,
        request: { accounts: [pounds] },
      }),
    ).rejects.toThrow(error);

    await service.update({
      savingGoalId: id,
      userId,
      request: { accounts: [pounds], currency: 'GBP' },
    });
    expect(await read(id)).toMatchObject({
      currency: 'GBP',
      currentAmount: 100,
    });
  });

  it('can change its currency while it names a deleted account', async () => {
    const { id } = await create(1000);
    await dataSource
      .getRepository(SavingGoal)
      .update({ id }, { accounts: [randomUUID()] });

    await service.update({
      savingGoalId: id,
      userId,
      request: { currency: 'EUR' },
    });

    expect(await read(id)).toMatchObject({ currency: 'EUR' });
  });

  it('waits for the deletion of the user before it locks accounts', async () => {
    const accountId = await createAccount(userId, 100);
    const { id } = await create(1000);

    await whileUserIsLocked(dataSource, userId, {
      accountId,
      run: () =>
        service.update({
          savingGoalId: id,
          userId,
          request: { accounts: [accountId] },
        }),
    });

    expect(await read(id)).toMatchObject({ accounts: [accountId] });
  });

  it('follows its only account when a bank sync changes the currency', async () => {
    const [synced, other] = [
      await createAccount(userId, 100),
      await createAccount(userId, 50),
    ];
    const only = await create(1000, [synced]);
    const both = await create(1000, [synced, other]);
    const accounts = dataSource.getRepository(Account);

    await updateSyncedAccount(
      accounts,
      await accounts.findOneByOrFail({ id: synced }),
      { currency: 'eur' },
    );

    expect(await read(only.id)).toMatchObject({
      currency: 'EUR',
      currentAmount: 100,
    });
    expect(await read(both.id)).toMatchObject({
      currency: 'GBP',
      currentAmount: 50,
    });
  });

  it('follows its accounts once syncs have changed them all', async () => {
    const ids = [
      await createAccount(userId, 100),
      await createAccount(userId, 50),
    ];
    // It can still name an account deleted long ago.
    const { id } = await create(1000, ids);
    const goals = dataSource.getRepository(SavingGoal);
    await goals.update({ id }, { accounts: [...ids, randomUUID()] });
    const accounts = dataSource.getRepository(Account);

    for (const [index, currency] of ['GBP', 'EUR'].entries()) {
      await updateSyncedAccount(
        accounts,
        await accounts.findOneByOrFail({ id: ids[index] }),
        { currency: 'EUR' },
      );
      expect(await read(id)).toMatchObject({ currency });
    }
    expect(await read(id)).toMatchObject({ currentAmount: 150 });
  });

  it('repairs the goal when a slow sync undoes a manual currency change', async () => {
    const synced = await createAccount(userId, 100);
    const { id } = await create(1000, [synced]);
    const accounts = dataSource.getRepository(Account);
    // What the sync read before it asked the bank.
    const stale = await accounts.findOneByOrFail({ id: synced });
    await accounts.update({ id: synced }, { currency: 'EUR' });
    await dataSource
      .getRepository(SavingGoal)
      .update({ id }, { currency: 'EUR' });

    await updateSyncedAccount(accounts, stale, { currency: 'GBP' });

    expect(await read(id)).toMatchObject({
      currency: 'GBP',
      currentAmount: 100,
    });
  });

  describe('while a sync changes the currency of the account', () => {
    /** Runs the edit once the sync holds its locks, and commits when it waits. */
    const editDuringSync = async <T>(
      accountId: string,
      edit: () => Promise<T>,
    ): Promise<PromiseSettledResult<T>> => {
      const sync = dataSource.createQueryRunner();
      await sync.startTransaction();
      try {
        const accounts = sync.manager.getRepository(Account);
        await updateSyncedAccount(
          accounts,
          await accounts.findOneByOrFail({ id: accountId }),
          { currency: 'EUR' },
        );
        const [{ pid }]: { pid: number }[] = await sync.query(
          'SELECT pg_backend_pid() AS "pid"',
        );
        const result = Promise.allSettled([edit()]);
        await vi.waitFor(
          async () => {
            const waiting: unknown[] = await dataSource.query(
              'SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))',
              [pid],
            );
            expect(waiting).toHaveLength(1);
          },
          { timeout: 5_000 },
        );
        await sync.commitTransaction();
        return (await result)[0];
      } finally {
        if (sync.isTransactionActive) await sync.rollbackTransaction();
        await sync.release();
      }
    };

    it('keeps the new currency when the goal is renamed', async () => {
      const synced = await createAccount(userId, 100);
      const { id } = await create(1000, [synced]);

      const edit = await editDuringSync(synced, () =>
        service.update({
          savingGoalId: id,
          userId,
          request: { name: 'Trip' },
        }),
      );

      expect(edit.status).toBe('fulfilled');
      expect(await read(id)).toMatchObject({
        name: 'Trip',
        currency: 'EUR',
        currentAmount: 100,
      });
    });

    it('refuses to link the account to a goal in the old currency', async () => {
      const synced = await createAccount(userId, 100);
      const { id } = await create(1000);

      const edit = await editDuringSync(synced, () =>
        service.update({
          savingGoalId: id,
          userId,
          request: { accounts: [synced] },
        }),
      );

      expect(edit).toMatchObject({
        status: 'rejected',
        reason: { message: "The linked accounts must use the goal's currency" },
      });
    });
  });

  it('gives existing goals the currency that the apps showed', async () => {
    const migration = new AddSavingGoalCurrency1798700000000();
    const [deleted, euros, pounds, others] = [
      await createAccount(userId, 1, 'CHF'),
      await createAccount(userId, 1, 'EUR'),
      await createAccount(userId, 1),
      await createAccount(otherUserId, 1, 'USD'),
    ];
    await dataSource.getRepository(Account).softDelete(deleted);
    const runner = dataSource.createQueryRunner();
    // Users deleted before the foreign key left goals it does not accept. Not
    // in the transaction: PostgreSQL always checks the rows that it created.
    await runner.query('SET session_replication_role = replica');
    const [orphan]: { id: string }[] = await runner.query(
      `INSERT INTO "saving_goals" ("name", "target_amount", "accounts", "userId", "currency")
       VALUES ('Goal', 10, '', $1, 'XXX') RETURNING "id"`,
      [randomUUID()],
    );
    await runner.query('RESET session_replication_role');
    await runner.startTransaction();
    try {
      await migration.down(runner);
      await runner.query(
        `UPDATE "users" SET "default_currency" = 'jpy' WHERE "id" = $1`,
        [userId],
      );
      const goals: [string, string[], string][] = [
        [userId, [euros], 'EUR'],
        // The first account, whatever the order in the goal.
        [userId, [pounds, euros], 'EUR'],
        // The apps don't show deleted accounts.
        [userId, [deleted, euros], 'EUR'],
        [userId, [deleted], 'JPY'],
        // The default currency: the accounts are gone, or aren't the user's.
        [userId, [randomUUID()], 'JPY'],
        [userId, [], 'JPY'],
        [userId, [others], 'JPY'],
        // This user has no default currency.
        [otherUserId, [], 'GBP'],
      ];
      const ids: string[] = [];
      for (const [owner, accounts] of goals) {
        const [{ id }]: { id: string }[] = await runner.query(
          `INSERT INTO "saving_goals" ("name", "target_amount", "accounts", "userId")
           VALUES ('Goal', 10, $1, $2) RETURNING "id"`,
          [accounts.join(','), owner],
        );
        ids.push(id);
      }

      goals.push([randomUUID(), [], 'GBP']);
      ids.push(orphan.id);

      await migration.up(runner);

      const rows = await runner.query(
        `SELECT "currency" FROM "saving_goals" WHERE "id" = ANY($1) ORDER BY array_position($1, "id")`,
        [ids],
      );
      expect(rows.map((row: { currency: string }) => row.currency)).toEqual(
        goals.map(([, , currency]) => currency),
      );
    } finally {
      await runner.rollbackTransaction();
      await runner.manager.delete(SavingGoal, orphan);
      await runner.release();
    }
  });

  it('finds the accounts of older goals with ids in upper case', async () => {
    const migration = new AddSavingGoalCurrency1798700000000();
    const accountId = await createAccount(userId, 100, 'EUR');
    const runner = dataSource.createQueryRunner();
    await runner.startTransaction();
    try {
      await migration.down(runner);
      const [{ id }]: { id: string }[] = await runner.query(
        `INSERT INTO "saving_goals" ("name", "target_amount", "accounts", "userId")
         VALUES ('Goal', 1000, $1, $2) RETURNING "id"`,
        [accountId.toUpperCase(), userId],
      );
      await migration.up(runner);

      const goals = runner.manager.getRepository(SavingGoal);
      const goal = await goals.findOneByOrFail({ id });
      expect(
        SavingGoalDto.fromDomain(goal, await service.findUserAccounts(userId)),
      ).toMatchObject({ currency: 'EUR', currentAmount: 100 });

      const accounts = new AccountsService(
        runner.manager.getRepository(Account),
        {} as InstitutionsService,
      );
      await accounts.update({
        accountId,
        userId,
        dto: { currency: 'USD' } as UpdateAccountRequest,
      });
      expect(await goals.findOneByOrFail({ id })).toMatchObject({
        currency: 'USD',
      });
      await accounts.removeUserAccount({
        user_id: userId,
        account_id: accountId,
      });
      expect(await goals.findOneByOrFail({ id })).toMatchObject({
        accounts: [],
      });
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });

  it('replaces the linked accounts', async () => {
    const [first, second] = [
      await createAccount(userId, 100),
      await createAccount(userId, 50),
    ];
    const { id } = await create(1000, [first, second]);

    await service.update({
      savingGoalId: id,
      userId,
      request: { accounts: [second.toUpperCase()] },
    });

    expect(await read(id)).toMatchObject({
      accounts: [second],
      currentAmount: 50,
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
