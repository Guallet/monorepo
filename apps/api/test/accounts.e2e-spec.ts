import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountsService } from '../src/features/accounts/accounts.service';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { AccountType } from '../src/features/accounts/entities/accountType.model';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import type { InstitutionsService } from '../src/features/institutions/institutions.service';
import { BankConnection } from '../src/features/openbanking/entities/bank-connection.entity';
import { ConnectedAccount } from '../src/features/openbanking/entities/connected-account.entity';
import { UpdateAccountRequest } from '../src/features/accounts/dto/update-account-request.dto';
import { SavingGoal } from '../src/features/saving-goals/entities/saving-goal.entity';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { User } from '../src/features/users/entities/user.entity';
import { whileUserIsLocked } from './while-user-is-locked';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Account balance updates on PostgreSQL', () => {
  let dataSource: DataSource;
  const userId = randomUUID();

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
    await dataSource.getRepository(User).insert({
      id: userId,
      email: `${userId}@example.test`,
      name: 'Test',
    });
  });

  afterAll(async () => {
    const accounts = dataSource.getRepository(Account);
    for (const { id } of await accounts.findBy({ user_id: userId })) {
      await dataSource.getRepository(Transaction).delete({ accountId: id });
      await accounts.delete({ id });
    }
    await dataSource.getRepository(User).delete({ id: userId });
    await dataSource.destroy();
  });

  it('keeps the adjustments and the balance equal under concurrent updates', async () => {
    const accounts = dataSource.getRepository(Account);
    const service = new AccountsService(accounts, {} as InstitutionsService);
    const account = { type: AccountType.CURRENT_ACCOUNT, currency: 'GBP' };
    const { id } = await accounts.save({
      ...account,
      user_id: userId,
      name: 'Test',
      balance: 100.1,
    });

    await Promise.all(
      [150.3, 120.7, 90.2, 200.9, 60.5].map((balance) =>
        service.update({
          accountId: id,
          userId,
          dto: {
            ...account,
            name: 'Test',
            balance,
            create_balance_transaction: true,
          },
        }),
      ),
    );

    const { balance } = await accounts.findOneByOrFail({ id });
    const adjustments = await dataSource
      .getRepository(Transaction)
      .findBy({ accountId: id });
    const total = adjustments.reduce((sum, t) => sum + Number(t.amount), 0);
    expect(adjustments).toHaveLength(5);
    expect(100.1 + total).toBeCloseTo(Number(balance), 6);
    // Stored without floating-point noise.
    for (const { amount } of adjustments) {
      expect(String(amount)).toMatch(/^-?\d+(\.\d{1,2})?$/);
    }
  });

  it('deletes an account with its transactions, and nothing else', async () => {
    const accounts = dataSource.getRepository(Account);
    const transactions = dataSource.getRepository(Transaction);
    const service = new AccountsService(accounts, {} as InstitutionsService);
    const [deleted, kept] = await accounts.save(
      ['Deleted', 'Kept'].map((name) => ({
        type: AccountType.CURRENT_ACCOUNT,
        currency: 'GBP',
        user_id: userId,
        name,
        balance: 0,
      })),
    );
    await transactions.save(
      [deleted, deleted, kept].map(({ id }) => ({
        accountId: id,
        amount: 1,
        currency: 'GBP',
        date: new Date(),
      })),
    );

    const goals = dataSource.getRepository(SavingGoal);
    const [shared, single] = await goals.save(
      [[deleted.id, kept.id], [deleted.id]].map((ids) => ({
        userId,
        name: 'Goal',
        target_amount: 10,
        currency: 'GBP',
        accounts: ids,
      })),
    );

    await expect(
      service.removeUserAccount({
        user_id: randomUUID(),
        account_id: deleted.id,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(await transactions.countBy({ accountId: deleted.id })).toBe(2);

    const removed = await service.removeUserAccount({
      user_id: userId,
      account_id: deleted.id,
    });

    expect(removed.id).toBe(deleted.id);
    expect(await accounts.existsBy({ id: deleted.id })).toBe(false);
    expect(await transactions.countBy({ accountId: deleted.id })).toBe(0);
    expect(await transactions.countBy({ accountId: kept.id })).toBe(1);
    expect((await goals.findOneByOrFail({ id: shared.id })).accounts).toEqual([
      kept.id,
    ]);
    expect((await goals.findOneByOrFail({ id: single.id })).accounts).toEqual(
      [],
    );
  });

  it('keeps saving goals in the currency of their accounts', async () => {
    const accounts = dataSource.getRepository(Account);
    const goals = dataSource.getRepository(SavingGoal);
    const service = new AccountsService(accounts, {} as InstitutionsService);
    const [pounds, euros, single] = await accounts.save(
      ['GBP', 'EUR', 'GBP'].map((currency) => ({
        type: AccountType.SAVINGS,
        currency,
        user_id: userId,
        name: currency,
        balance: 0,
      })),
    );
    const [mixed, only] = await goals.save(
      [
        [pounds.id, euros.id],
        [single.id, randomUUID()],
      ].map((ids) => ({
        userId,
        name: 'Goal',
        target_amount: 10,
        currency: 'GBP',
        accounts: ids,
      })),
    );
    const currencyOf = async ({ id }: SavingGoal) =>
      (await goals.findOneByOrFail({ id })).currency;

    await expect(
      service.update({
        accountId: pounds.id,
        userId,
        dto: { currency: 'USD' } as UpdateAccountRequest,
      }),
    ).rejects.toThrow('Unlink the account from the saving goals');

    await service.update({
      accountId: single.id,
      userId,
      dto: { currency: 'USD' } as UpdateAccountRequest,
    });
    expect(await currencyOf(only)).toBe('USD');

    await service.removeUserAccount({
      user_id: userId,
      account_id: pounds.id,
    });
    expect(await currencyOf(mixed)).toBe('EUR');
  });

  it('moves a goal that no account counts towards once they agree', async () => {
    const accounts = dataSource.getRepository(Account);
    const goals = dataSource.getRepository(SavingGoal);
    const service = new AccountsService(accounts, {} as InstitutionsService);
    const [dollars, euros] = await accounts.save(
      ['USD', 'EUR'].map((currency) => ({
        type: AccountType.SAVINGS,
        currency,
        user_id: userId,
        name: currency,
        balance: 0,
      })),
    );
    // Bank syncs can leave a goal like this.
    const { id } = await goals.save({
      userId,
      name: 'Goal',
      target_amount: 10,
      currency: 'GBP',
      accounts: [dollars.id, euros.id],
    });

    await service.update({
      accountId: euros.id,
      userId,
      dto: { currency: 'USD' } as UpdateAccountRequest,
    });

    expect((await goals.findOneByOrFail({ id })).currency).toBe('USD');
  });

  it('waits for the deletion of the user before it locks the account', async () => {
    const accounts = dataSource.getRepository(Account);
    const service = new AccountsService(accounts, {} as InstitutionsService);
    const [pounds, euros] = await accounts.save(
      ['GBP', 'EUR'].map((currency) => ({
        type: AccountType.SAVINGS,
        currency,
        user_id: userId,
        name: currency,
        balance: 0,
      })),
    );
    // Without the first account, the goal changes its currency.
    await dataSource.getRepository(SavingGoal).save({
      userId,
      name: 'Goal',
      target_amount: 10,
      currency: 'GBP',
      accounts: [pounds.id, euros.id],
    });

    await whileUserIsLocked(dataSource, userId, {
      accountId: pounds.id,
      run: () =>
        service.removeUserAccount({ user_id: userId, account_id: pounds.id }),
    });

    expect(await accounts.existsBy({ id: pounds.id })).toBe(false);
  });

  it('waits for a bank sync before it locks the account', async () => {
    const accounts = dataSource.getRepository(Account);
    const service = new AccountsService(accounts, {} as InstitutionsService);
    const account = await accounts.save({
      type: AccountType.CURRENT_ACCOUNT,
      currency: 'GBP',
      user_id: userId,
      name: 'Synced',
      balance: 0,
    });
    const connection = await dataSource.getRepository(BankConnection).save({
      user_id: userId,
      provider_id: 'nordigen',
      accounts: [],
    });
    await dataSource.getRepository(ConnectedAccount).save({
      user_id: userId,
      provider: 'nordigen',
      remote_account_id: 'remote',
      guallet_account_id: account.id,
    });
    // A sync holds this lock and writes through other database connections.
    const sync = dataSource.createQueryRunner();
    await sync.startTransaction();
    let removal: Promise<unknown> | undefined;
    try {
      const [{ pid }]: { pid: number }[] = await sync.query(
        'SELECT pg_backend_pid() AS "pid"',
      );
      await sync.query(
        'SELECT 1 FROM "bank_connections" WHERE "id" = $1 FOR UPDATE',
        [connection.id],
      );
      removal = service.removeUserAccount({
        user_id: userId,
        account_id: account.id,
      });
      await vi.waitFor(async () => {
        const waiting: unknown[] = await dataSource.query(
          `SELECT 1 FROM "pg_stat_activity"
           WHERE $1 = ANY(pg_blocking_pids("pid"))`,
          [pid],
        );
        expect(waiting).toHaveLength(1);
      });
      // Fails if the removal already holds the account: that is the deadlock.
      await dataSource.query(
        'SELECT 1 FROM "accounts" WHERE "id" = $1 FOR UPDATE NOWAIT',
        [account.id],
      );
    } finally {
      await sync.rollbackTransaction();
      await sync.release();
      await removal;
    }
    expect(await accounts.existsBy({ id: account.id })).toBe(false);
  });
});
