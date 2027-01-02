import { describe, expect, it, vi } from 'vitest';
import { BankSyncService } from './banksync.service';

const context = {
  userId: 'user',
  connectionId: 'connection',
  credentials: { apiKey: 'key' },
};

function setup() {
  const mappings = {
    find: vi.fn().mockResolvedValue([
      {
        user_id: 'user',
        provider: 'banksync',
        remote_connection_id: 'unavailable-bank',
        remote_account_id: '["unavailable-bank","remote"]',
        guallet_account_id: 'local',
        is_linked: true,
      },
      {
        user_id: 'user',
        provider: 'banksync',
        remote_connection_id: 'healthy-bank',
        remote_account_id: '["healthy-bank","healthy"]',
        guallet_account_id: 'healthy-local',
        is_linked: true,
      },
      {
        user_id: 'user',
        provider: 'banksync',
        remote_connection_id: 'unavailable-bank',
        remote_account_id: '["unavailable-bank","unlinked"]',
        guallet_account_id: 'unlinked-local',
        is_linked: false,
      },
    ]),
  };
  const accounts = {
    find: vi
      .fn()
      .mockResolvedValue([
        { id: 'local', name: 'My savings', currency: 'GBP' },
      ]),
  };
  const client = {
    getBanks: vi.fn().mockResolvedValue([
      {
        id: 'unavailable-bank',
        name: 'Unavailable bank',
        connectionStatus: { connected: false },
      },
      { id: 'healthy-bank', name: 'Healthy bank' },
    ]),
    getAccounts: vi
      .fn()
      .mockResolvedValue([
        { id: 'healthy', name: 'Current account', currency: 'GBP' },
      ]),
  };
  const service = new BankSyncService(
    mappings as never,
    accounts as never,
    {} as never,
    client as never,
  );
  return { service, client, accounts };
}

describe('BankSync unavailable linked accounts', () => {
  it.each([
    'disconnected',
    'request failed',
    'bank removed',
    'account removed',
  ])('retains unlink identity when %s', async (scenario) => {
    const { service, client, accounts } = setup();
    if (scenario === 'request failed') {
      client.getBanks.mockResolvedValue([
        { id: 'unavailable-bank', name: 'Unavailable bank' },
        { id: 'healthy-bank', name: 'Healthy bank' },
      ]);
      client.getAccounts.mockImplementation(async (_key, bankId) => {
        if (bankId === 'unavailable-bank') throw new Error('Expired consent');
        return [{ id: 'healthy', name: 'Current account', currency: 'GBP' }];
      });
    } else if (scenario === 'bank removed') {
      client.getBanks.mockResolvedValue([
        { id: 'healthy-bank', name: 'Healthy bank' },
      ]);
    } else if (scenario === 'account removed') {
      client.getBanks.mockResolvedValue([
        { id: 'unavailable-bank', name: 'Unavailable bank' },
        { id: 'healthy-bank', name: 'Healthy bank' },
      ]);
      client.getAccounts.mockImplementation(async (_key, bankId) =>
        bankId === 'unavailable-bank'
          ? []
          : [{ id: 'healthy', name: 'Current account', currency: 'GBP' }],
      );
    }
    const discovered = await service.listAccounts(context);
    expect(discovered).toHaveLength(2);
    expect(discovered).toContainEqual(
      expect.objectContaining({
        id: JSON.stringify(['unavailable-bank', 'remote']),
        name: 'My savings',
        currency: 'GBP',
        linkedAccountId: 'local',
        status: 'unavailable',
      }),
    );
    expect(discovered).toContainEqual(
      expect.objectContaining({
        id: JSON.stringify(['healthy-bank', 'healthy']),
        linkedAccountId: 'healthy-local',
      }),
    );
    expect(accounts.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user_id: 'user' }),
      }),
    );
  });
  it('does not turn a provider-wide discovery failure into an empty success', async () => {
    const { service, client } = setup();
    client.getBanks.mockRejectedValue(new Error('Invalid credentials'));
    await expect(service.listAccounts(context)).rejects.toThrow(
      'Invalid credentials',
    );
  });
});

describe('BankSync import', () => {
  it('saves the currency of a new account in upper case', async () => {
    const save = vi.fn(async (_entity, value) => ({ id: 'new', ...value }));
    const update = vi.fn().mockResolvedValue({ affected: 1 });
    const service = new BankSyncService(
      {
        findOne: vi.fn().mockResolvedValue(null),
        save: vi.fn(),
        update,
      } as never,
      {
        update,
        manager: {
          transaction: (callback: (manager: unknown) => unknown) =>
            callback({
              save,
              getRepository: () => ({ update }),
              query: vi.fn(async () => []),
            }),
        },
      } as never,
      {} as never,
      {
        getBanks: vi.fn().mockResolvedValue([{ id: 'bank', name: 'Bank' }]),
        getAccounts: vi
          .fn()
          .mockResolvedValue([
            { id: 'remote', name: 'Current', currency: 'gbp', balance: 5 },
          ]),
        getTransactions: vi
          .fn()
          .mockResolvedValue({ transactions: [], removedIds: [] }),
      } as never,
    );

    await service.importAccounts({
      ...context,
      accountIds: [JSON.stringify(['bank', 'remote'])],
    });

    expect(save.mock.calls[0][1]).toMatchObject({
      balance: 5,
      currency: 'GBP',
    });
    expect(update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ balance: 5, currency: 'GBP' }),
    );
  });
});
