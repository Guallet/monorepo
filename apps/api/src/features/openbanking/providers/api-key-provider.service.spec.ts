import { NotFoundException } from '@nestjs/common';
import { AccountSource } from 'src/features/accounts/entities/accountSource.model';
import { LunchFlowService } from './lunchflow/lunchflow.service';
import { SynciService } from './synci/synci.service';

const context = {
  userId: 'user',
  connectionId: 'connection',
  credentials: { apiKey: 'key' },
};

function setup() {
  const links = {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn().mockResolvedValue(null),
    save: vi.fn(async (value: unknown) => value),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const update = vi.fn().mockResolvedValue({ affected: 1 });
  const manager = {
    getRepository: () => ({ update }),
    query: vi.fn(async () => []),
    save: vi.fn(async (_entity: unknown, value: object) => ({
      id: 'local',
      ...value,
    })),
  };
  const accounts = {
    findOne: vi.fn(),
    update,
    manager: {
      transaction: vi.fn((run: (m: unknown) => unknown) => run(manager)),
    },
  };
  const transactions = {
    find: vi.fn().mockResolvedValue([]),
    upsert: vi.fn().mockResolvedValue({}),
    save: vi.fn(async (value: unknown) => value),
    createQueryBuilder: vi.fn(),
  };
  const lunchflowClient = {
    getAccounts: vi
      .fn()
      .mockResolvedValue([
        { id: 7, name: 'Provider name', currency: 'eur', connection_id: 3 },
      ]),
    getBalance: vi.fn().mockResolvedValue({ amount: 12.5, currency: 'eur' }),
    getTransactions: vi.fn().mockResolvedValue([]),
  };
  const synciClient = {
    getAccounts: vi.fn().mockResolvedValue([
      {
        id: 'a1',
        name: 'Synci account',
        raw: { id: 'a1' },
        balance_amount: 5,
        balance_currency: 'GBP',
      },
    ]),
    getBalance: vi.fn(() => ({ amount: 5, currency: 'GBP' })),
    getTransactions: vi.fn().mockResolvedValue([]),
  };
  const lunchflow = new LunchFlowService(
    links as never,
    accounts as never,
    transactions as never,
    lunchflowClient as never,
  );
  const synci = new SynciService(
    links as never,
    accounts as never,
    transactions as never,
    synciClient as never,
  );
  return {
    links,
    accounts,
    manager,
    lunchflowClient,
    synciClient,
    lunchflow,
    synci,
  };
}

describe('ApiKeyProviderService', () => {
  it('creates an account and link when importing a new provider account', async () => {
    const { lunchflow, manager, links } = setup();
    expect(
      await lunchflow.importAccounts({ ...context, accountIds: ['7'] }),
    ).toEqual(['local']);
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        user_id: 'user',
        name: 'Provider name',
        balance: 12.5,
        currency: 'EUR',
        source: AccountSource.IMPORTED,
        source_name: 'Lunch Flow',
      }),
    );
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        provider: 'lunchflow',
        remote_account_id: '7',
        remote_connection_id: '3',
        is_linked: true,
      }),
    );
    expect(links.update).toHaveBeenCalledWith(
      { id: 'local' },
      expect.objectContaining({ last_synced_at: expect.any(Date) }),
    );
  });

  it('rejects accounts the provider no longer returns', async () => {
    const { lunchflow } = setup();
    await expect(
      lunchflow.importAccounts({ ...context, accountIds: ['missing'] }),
    ).rejects.toThrow('One or more Lunch Flow accounts are unavailable');
  });

  it('relinks an existing account without renaming it', async () => {
    const { lunchflow, links, accounts, manager } = setup();
    const mapping = {
      id: 'link',
      user_id: 'user',
      remote_account_id: '7',
      guallet_account_id: 'local',
      is_linked: false,
    };
    const local = {
      id: 'local',
      user_id: 'user',
      name: 'My rename',
      currency: 'EUR',
    };
    links.findOne.mockResolvedValue(mapping);
    accounts.findOne.mockResolvedValue(local);
    await lunchflow.importAccounts({ ...context, accountIds: ['7'] });
    // Even a matching snapshot may be stale by the time the bank replies.
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('FROM "saving_goals"'),
      ['user', 'EUR', 'local'],
    );
    // Only what the bank owns is written, so the name can't change.
    expect(accounts.update).toHaveBeenCalledWith(
      { id: 'local', user_id: 'user' },
      {
        balance: 12.5,
        currency: 'EUR',
        source: AccountSource.IMPORTED,
        source_name: 'Lunch Flow',
      },
    );
    expect(links.update).toHaveBeenLastCalledWith(
      { id: 'link' },
      { is_linked: true },
    );
  });

  it('fails the import when the linked Guallet account is gone', async () => {
    const { lunchflow, links, accounts } = setup();
    links.findOne.mockResolvedValue({ guallet_account_id: 'gone' });
    accounts.findOne.mockResolvedValue(null);
    await expect(
      lunchflow.importAccounts({ ...context, accountIds: ['7'] }),
    ).rejects.toThrow(NotFoundException);
  });

  it('syncs linked accounts and reports the ones that failed', async () => {
    const { synci, synciClient, links, accounts } = setup();
    const lastSyncedAt = new Date('2026-11-20T08:00:00Z');
    links.find.mockResolvedValue([
      {
        user_id: 'user',
        remote_account_id: 'a1',
        guallet_account_id: 'local',
        last_synced_at: lastSyncedAt,
      },
      { user_id: 'user', remote_account_id: 'gone', guallet_account_id: 'x' },
    ]);
    accounts.findOne.mockResolvedValue({
      id: 'local',
      name: 'Kept',
      currency: 'GBP',
    });
    const result = await synci.sync(context);
    expect(result).toEqual({
      accountsSynced: 1,
      errors: ['gone'],
      newUncategorizedCount: 0,
    });
    expect(synciClient.getTransactions).toHaveBeenCalledWith(
      'key',
      'a1',
      '2026-11-13',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });

  it('fetches the full Synci history on import', async () => {
    const { synci, synciClient } = setup();
    await synci.importAccounts({ ...context, accountIds: ['a1'] });
    expect(synciClient.getTransactions).toHaveBeenCalledWith('key', 'a1');
  });

  it('unlinks only the requested provider account', async () => {
    const { synci, links } = setup();
    await synci.unlinkAccount({ ...context, accountId: 'a1' });
    expect(links.update).toHaveBeenCalledWith(
      { provider: 'synci', user_id: 'user', remote_account_id: 'a1' },
      { is_linked: false },
    );
    links.update.mockResolvedValue({ affected: 0 });
    await expect(
      synci.unlinkAccount({ ...context, accountId: 'a1' }),
    ).rejects.toThrow(NotFoundException);
  });
});
