import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { UpperCaseCurrencyCodes1797900000000 } from '../src/database/migrations/1797900000000-UpperCaseCurrencyCodes';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import { updateSyncedAccount } from '../src/features/openbanking/providers/update-synced-account';
import {
  RecurrenceCadence,
  RecurringPaymentType,
  RegularPayment,
} from '../src/features/regular-payments/entities/regular-payment.entity';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { persistBankTransactions } from '../src/features/transactions/persist-bank-transactions';
import { User } from '../src/features/users/entities/user.entity';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Currency codes on PostgreSQL', () => {
  let dataSource: DataSource;
  const userId = randomUUID();
  let accountId: string;

  const stored = async (
    table: string,
    column = 'currency',
    owner = 'user_id',
  ) =>
    (
      await dataSource.query(
        `SELECT "${column}" AS code FROM "${table}" WHERE "${owner}" = $1`,
        [owner === 'accountId' ? accountId : userId],
      )
    ).map(({ code }: { code: string }) => code);
  const codes = async () => ({
    accounts: await stored('accounts'),
    budgets: await stored('budgets'),
    payments: await stored('regular_payments'),
    transactions: await stored('transactions', 'currency', 'accountId'),
    defaultCurrency: await stored('users', 'default_currency', 'id'),
    preferred: await stored('users', 'preferred_currencies', 'id'),
  });
  const upperCased = {
    accounts: ['GBP'],
    budgets: ['GBP'],
    payments: ['GBP'],
    transactions: ['GBP'],
    defaultCurrency: ['GBP'],
    preferred: ['GBP,EUR'],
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
        RegularPayment,
        Transaction,
        User,
      ],
    }).initialize();

    await dataSource.getRepository(User).insert({
      id: userId,
      email: `${userId}@example.test`,
      name: 'Test',
      default_currency: 'GBP',
      preferred_currencies: ['GBP', 'EUR'],
    });
    const account = await dataSource.getRepository(Account).save({
      user_id: userId,
      name: 'Current',
      balance: 0,
      currency: 'GBP',
    });
    accountId = account.id;
    await dataSource
      .getRepository(Budget)
      .save({ user_id: userId, name: 'Food', amount: 10, currency: 'GBP' });
    await dataSource.getRepository(RegularPayment).save({
      user_id: userId,
      name: 'Rent',
      amount: 10,
      currency: 'GBP',
      type: Object.values(RecurringPaymentType)[0],
      cadence: Object.values(RecurrenceCadence)[0],
    });
    await persistBankTransactions(
      dataSource.getRepository(Transaction),
      accountId,
      [
        {
          accountId,
          externalId: randomUUID(),
          amount: -5,
          currency: 'gbp',
          date: new Date(),
          description: 'Shop',
        } as Transaction,
      ],
    );
  });

  afterAll(async () => {
    await dataSource.getRepository(Transaction).delete({ accountId });
    await dataSource.getRepository(RegularPayment).delete({ user_id: userId });
    await dataSource.getRepository(Budget).delete({ user_id: userId });
    await dataSource.getRepository(Account).delete({ user_id: userId });
    await dataSource.getRepository(User).delete({ id: userId });
    await dataSource.destroy();
  });

  it('are saved in upper case by a bank sync', async () => {
    const accounts = dataSource.getRepository(Account);
    const account = await accounts.findOneByOrFail({ id: accountId });
    await updateSyncedAccount(accounts, account, { currency: 'eur' });
    expect(account.currency).toBe('EUR');
    expect(await stored('accounts')).toEqual(['EUR']);

    await updateSyncedAccount(accounts, account, { currency: 'gbp' });
    expect(await codes()).toEqual(upperCased);
  });

  it('are migrated without touching category suggestions', async () => {
    // Written directly, as rows saved before the API converted codes.
    for (const table of ['accounts', 'budgets', 'regular_payments']) {
      await dataSource.query(
        `UPDATE "${table}" SET currency = 'gbp' WHERE user_id = $1`,
        [userId],
      );
    }
    await dataSource.query(
      `UPDATE users SET default_currency = 'gbp', preferred_currencies = 'gbp,EUR' WHERE id = $1`,
      [userId],
    );
    await dataSource.query(
      `UPDATE transactions SET currency = 'gbp' WHERE "accountId" = $1`,
      [accountId],
    );
    await dataSource.query(
      `INSERT INTO transaction_suggestions (user_id, transaction_id, source, fingerprint)
       SELECT $1, id, 'rule', 'test' FROM transactions WHERE "accountId" = $2`,
      [userId, accountId],
    );
    expect(await stored('transactions', 'currency', 'accountId')).toEqual([
      'gbp',
    ]);
    const revision = await stored('transactions', 'revision', 'accountId');

    await dataSource.transaction((manager) =>
      new UpperCaseCurrencyCodes1797900000000().up(manager.queryRunner!),
    );

    expect(await codes()).toEqual(upperCased);
    expect(await stored('transactions', 'revision', 'accountId')).toEqual(
      revision,
    );
    expect(await stored('transaction_suggestions', 'status')).toEqual([
      'pending',
    ]);

    // The trigger works again afterwards.
    await dataSource.query(
      `UPDATE transactions SET amount = -6 WHERE "accountId" = $1`,
      [accountId],
    );
    expect(await stored('transaction_suggestions', 'status')).toEqual([
      'superseded',
    ]);
  });
});
