import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { AccountType } from '../src/features/accounts/entities/accountType.model';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import { ConnectedAccount } from '../src/features/openbanking/entities/connected-account.entity';
import type {
  BankProvider,
  ProviderContext,
} from '../src/features/openbanking/providers/bank-provider.interface';
import { BankSyncService } from '../src/features/openbanking/providers/banksync/banksync.service';
import { LunchFlowService } from '../src/features/openbanking/providers/lunchflow/lunchflow.service';
import { NordigenService } from '../src/features/openbanking/providers/nordigen/nordigen.service';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { User } from '../src/features/users/entities/user.entity';

const REMOTE = { id: 'remote', name: 'Bank name', currency: 'GBP' };
const BANK_BALANCE = 100;

const resolves = (value: unknown) => () => Promise.resolve(value);

/**
 * Edits made to an account while its bank sync runs. Needs a migrated database
 * (`DATABASE_*` variables).
 */
describe('Bank sync on PostgreSQL', () => {
  let dataSource: DataSource;
  let duringSync: () => Promise<unknown>;
  let duringFetch: () => Promise<unknown>;
  let beforeCompletion: () => Promise<unknown>;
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
        Property,
        PropertyValuation,
        Budget,
        Category,
        ConnectedAccount,
        Institution,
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

  beforeEach(() => {
    duringSync = resolves(undefined);
    duringFetch = resolves(undefined);
    beforeCompletion = resolves(undefined);
  });

  afterEach(async () => {
    await dataSource.getRepository(Account).delete({ user_id: userId });
  });

  afterAll(async () => {
    await dataSource.getRepository(User).delete({ id: userId });
    await dataSource.destroy();
  });

  const repositories = () => {
    const links = dataSource.getRepository(ConnectedAccount);
    return [
      Object.assign(Object.create(links) as typeof links, {
        update: async (
          ...[where, columns]: Parameters<typeof links.update>
        ) => {
          if ('last_synced_at' in columns) await beforeCompletion();
          return links.update(where, columns);
        },
      }),
      dataSource.getRepository(Account),
      dataSource.getRepository(Transaction),
    ] as const;
  };

  /** The bank answers only after `duringSync` is done. */
  const getTransactions = async <T>(result: T) => {
    await duringSync();
    return result;
  };

  const providers: Record<
    'lunchflow' | 'banksync' | 'nordigen',
    {
      remoteAccountId: string;
      sync: () => Promise<{ accountsSynced: number }>;
    }
  > = {
    lunchflow: {
      remoteAccountId: 'remote',
      sync: () =>
        new LunchFlowService(...repositories(), {
          getAccounts: resolves([REMOTE]),
          getBalance: resolves({ amount: BANK_BALANCE, currency: 'GBP' }),
          getTransactions: () => getTransactions([]),
        } as never).sync(context({ apiKey: 'key' })),
    },
    banksync: {
      remoteAccountId: '["bank","remote"]',
      sync: () =>
        new BankSyncService(...repositories(), {
          getBanks: resolves([{ id: 'bank', name: 'Bank' }]),
          getAccounts: resolves([{ ...REMOTE, balance: BANK_BALANCE }]),
          getTransactions: () =>
            getTransactions({ transactions: [], removedIds: [] }),
        } as never).sync(context({ apiKey: 'key' })),
    },
    nordigen: {
      remoteAccountId: 'remote',
      sync: () => {
        const [links, accounts, transactions] = repositories();
        return new NordigenService(
          {
            getToken: resolves('token'),
            getDetails: resolves({ account: REMOTE }),
            getBalances: resolves([
              {
                balanceType: 'closingBooked',
                balanceAmount: {
                  amount: String(BANK_BALANCE),
                  currency: 'GBP',
                },
              },
            ]),
            getTransactions: async () => {
              await duringFetch();
              return [];
            },
          } as never,
          { find: resolves([{ account_ids: ['remote'] }]) } as never,
          links,
          // Nordigen reads the account last, so the edit comes right after it.
          Object.assign(Object.create(accounts) as typeof accounts, {
            findOne: async (options: never) => {
              const account = await accounts.findOne(options);
              await duringSync();
              return account;
            },
          }),
          transactions,
        ).sync(context({ secretId: 'id', secretKey: 'key' }));
      },
    },
  };

  const context = (
    credentials: ProviderContext['credentials'],
  ): ProviderContext => ({
    userId,
    connectionId: 'connection',
    credentials,
  });

  const link = async (provider: BankProvider, remoteAccountId: string) => {
    const { id } = await dataSource.getRepository(Account).save({
      user_id: userId,
      name: 'Old name',
      balance: BANK_BALANCE,
      currency: 'GBP',
    });
    await dataSource.getRepository(ConnectedAccount).save({
      user_id: userId,
      provider,
      remote_account_id: remoteAccountId,
      guallet_account_id: id,
    });
    return id;
  };

  describe.each(['lunchflow', 'banksync', 'nordigen'] as const)(
    '%s',
    (provider) => {
      const { remoteAccountId, sync } = providers[provider];

      it('keeps edits and takes only the balance from the bank', async () => {
        const accounts = dataSource.getRepository(Account);
        const id = await link(provider, remoteAccountId);
        const edit = { name: 'New name', type: AccountType.SAVINGS };
        duringSync = () => accounts.update({ id }, { ...edit, balance: 150 });

        expect(await sync()).toMatchObject({ accountsSynced: 1 });

        const account = await accounts.findOneByOrFail({ id });
        expect(account).toMatchObject(edit);
        expect(Number(account.balance)).toBe(BANK_BALANCE);
      });

      it('waits for an update that is not committed yet', async () => {
        const accounts = dataSource.getRepository(Account);
        const id = await link(provider, remoteAccountId);

        let syncing: Promise<unknown> | undefined;
        await dataSource.transaction(async (manager) => {
          await manager.update(Account, { id }, { balance: 150 });
          const [{ pid }] = await manager.query<[{ pid: number }]>(
            'SELECT pg_backend_pid() AS pid',
          );
          syncing = sync();
          await vi.waitFor(async () => {
            const waiting = await dataSource.query<unknown[]>(
              `SELECT 1 FROM pg_stat_activity
               WHERE $1 = ANY(pg_blocking_pids(pid))
                 AND query ILIKE 'UPDATE%balance%'`,
              [pid],
            );
            expect(waiting).toHaveLength(1);
          }, 5000);
        });
        expect(await syncing).toMatchObject({ accountsSynced: 1 });

        const { balance } = await accounts.findOneByOrFail({ id });
        expect(Number(balance)).toBe(BANK_BALANCE);
      });

      it('does not re-create an account deleted meanwhile', async () => {
        const accounts = dataSource.getRepository(Account);
        const id = await link(provider, remoteAccountId);
        duringSync = () => accounts.delete({ id });

        expect(await sync()).toMatchObject({ accountsSynced: 0 });
        expect(await accounts.countBy({ user_id: userId })).toBe(0);
      });

      it('reports an account deleted just before the sync completes', async () => {
        const accounts = dataSource.getRepository(Account);
        const id = await link(provider, remoteAccountId);
        beforeCompletion = () => accounts.delete({ id });

        expect(await sync()).toMatchObject({
          accountsSynced: 0,
          errors: [remoteAccountId],
        });
        expect(await accounts.countBy({ user_id: userId })).toBe(0);
      });

      it('does not link an account again that was unlinked meanwhile', async () => {
        const links = dataSource.getRepository(ConnectedAccount);
        await link(provider, remoteAccountId);
        duringSync = () =>
          links.update({ user_id: userId }, { is_linked: false });

        await sync();

        const { is_linked } = await links.findOneByOrFail({ user_id: userId });
        expect(is_linked).toBe(false);
      });

      it('records the sync and what the bank sent on the link', async () => {
        const links = dataSource.getRepository(ConnectedAccount);
        await link(provider, remoteAccountId);

        await sync();

        const synced = await links.findOneOrFail({
          where: { user_id: userId },
          select: {
            id: true,
            is_linked: true,
            last_synced_at: true,
            raw: true,
          },
        });
        expect(synced).toMatchObject({
          is_linked: true,
          last_synced_at: expect.any(Date),
        });
        expect(JSON.stringify(synced.raw)).toContain(REMOTE.name);
      });
    },
  );

  describe('nordigen, while the bank answers', () => {
    const { remoteAccountId, sync } = providers.nordigen;

    it('does not re-create an account deleted meanwhile', async () => {
      const accounts = dataSource.getRepository(Account);
      const id = await link('nordigen', remoteAccountId);
      duringFetch = () => accounts.delete({ id });

      expect(await sync()).toMatchObject({
        accountsSynced: 0,
        errors: [remoteAccountId],
      });
      expect(await accounts.countBy({ user_id: userId })).toBe(0);
    });

    it('does not link an account again that was unlinked meanwhile', async () => {
      const links = dataSource.getRepository(ConnectedAccount);
      await link('nordigen', remoteAccountId);
      duringFetch = () =>
        links.update({ user_id: userId }, { is_linked: false });

      expect(await sync()).toMatchObject({
        accountsSynced: 0,
        errors: [remoteAccountId],
      });
      expect(await links.findOneByOrFail({ user_id: userId })).toMatchObject({
        is_linked: false,
      });
    });
  });
});
