import { NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import type { AccountsService } from '../../accounts/accounts.service';
import type { CategoriesService } from '../../categories/categories.service';
import type { UsersService } from '../../users/users.service';
import type { DataImportRequestDto } from '../dto/data-import-request.dto';
import { captureLogs } from '../../../../test/capture-logs';
import { CsvImportEngine } from './csv-import.engine';

const rows = (length: number) =>
  Array.from({ length }, (_, index) => ({
    Account: 'Everyday',
    Date: '2024-01-01',
    Amount: String(index + 1),
    Description: `Transaction ${index + 1}`,
  }));

interface SavedTransaction {
  amount: number;
  currency: string;
  categoryId: string | null;
  description: string;
}

/**
 * An engine with mocked services. `events` records, in order, what happens to
 * the database transaction and when each progress update has finished.
 */
function setup() {
  const events: string[] = [];
  const record = (event: string) => () => {
    events.push(event);
  };

  const save = vi.fn(async (entities: SavedTransaction[]) => {
    events.push(`save:${entities.length}`);
    return entities;
  });
  const onProgress = vi.fn(async (percent: number) => {
    // Without this, the events look the same if the engine doesn't wait.
    await Promise.resolve();
    events.push(`progress:${percent}`);
  });
  const createQueryRunner = vi.fn(() => ({
    connect: vi.fn(),
    startTransaction: vi.fn(record('start')),
    commitTransaction: vi.fn(record('commit')),
    rollbackTransaction: vi.fn(record('rollback')),
    release: vi.fn(record('release')),
    manager: { getRepository: () => ({ save }) },
  }));
  const accounts = {
    create: vi.fn(),
    findOneById: vi.fn().mockResolvedValue({ currency: 'EUR' }),
    getUserAccount: vi.fn().mockResolvedValue({ id: 'account-1' }),
  };
  const categories = { create: vi.fn(), findUserCategory: vi.fn() };

  const engine = new CsvImportEngine(
    { createQueryRunner } as unknown as DataSource,
    accounts as unknown as AccountsService,
    categories as unknown as CategoriesService,
    {
      findUserData: vi.fn().mockResolvedValue(null),
    } as unknown as UsersService,
  );
  const run = (request: Partial<DataImportRequestDto> = {}) =>
    engine.execute(
      'user-1',
      {
        format: 'csv',
        csvData: [],
        fieldMappings: {
          account: 'Account',
          date: 'Date',
          amount: 'Amount',
          description: 'Description',
          notes: '',
          category: 'Category',
        },
        accountMappings: {
          Everyday: { id: 'account-1', name: 'Everyday', shouldCreate: false },
        },
        categoryMappings: {},
        ...request,
      },
      onProgress,
    );

  return {
    accounts,
    categories,
    createQueryRunner,
    events,
    onProgress,
    run,
    save,
  };
}

describe('CsvImportEngine', () => {
  it('stops creating accounts after a mapping fails', async () => {
    const { accounts, run } = setup();
    accounts.create.mockRejectedValue(new Error('Account creation failed'));

    await expect(
      run({
        accountMappings: {
          First: { name: 'First', shouldCreate: true },
          Second: { name: 'Second', shouldCreate: true },
        },
      }),
    ).rejects.toThrow('Account creation failed');
    expect(accounts.create).toHaveBeenCalledTimes(1);
  });

  it('fails the import when a requested category cannot be created', async () => {
    const { categories, run } = setup();
    categories.create.mockRejectedValue(new Error('Category creation failed'));

    await expect(
      run({
        categoryMappings: {
          Groceries: { name: 'Groceries', shouldCreate: true },
        },
      }),
    ).rejects.toMatchObject({
      message:
        'A mapped category could not be created: Category creation failed',
      userMessage:
        'Category mapping for "Groceries" could not be created: Category creation failed',
    });
  });

  it('names a mapping only in the message for the user', async () => {
    const { categories, run } = setup();
    categories.findUserCategory.mockResolvedValue(null);

    await expect(
      run({
        accountMappings: { Secret: { name: 'Secret', shouldCreate: false } },
      }),
    ).rejects.toMatchObject({
      message: expect.not.stringContaining('Secret'),
      userMessage: expect.stringContaining('"Secret"'),
    });
    await expect(
      run({
        accountMappings: {},
        categoryMappings: {
          Secret: { id: 'gone', name: 'Secret', shouldCreate: false },
        },
      }),
    ).rejects.toMatchObject({
      message: expect.not.stringContaining('Secret'),
      userMessage: expect.stringContaining('"Secret"'),
    });
  });

  it('looks up mapped accounts within the importing user scope', async () => {
    const { accounts, run } = setup();
    accounts.getUserAccount.mockRejectedValue(new NotFoundException());

    await expect(
      run({
        accountMappings: {
          Foreign: { id: 'account-2', name: 'Foreign', shouldCreate: false },
        },
      }),
    ).rejects.toThrow(NotFoundException);
    expect(accounts.getUserAccount).toHaveBeenCalledWith('user-1', 'account-2');
    expect(accounts.findOneById).not.toHaveBeenCalled();
  });

  it('skips starting a transaction for empty input', async () => {
    const { createQueryRunner, onProgress, run } = setup();

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(createQueryRunner).not.toHaveBeenCalled();
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('saves an exact single batch and reports 100% progress', async () => {
    const { events, run } = setup();

    expect(await run({ csvData: rows(150) })).toEqual({
      processed: 150,
      failed: 0,
    });
    expect(events).toEqual([
      'start',
      'save:150',
      'progress:100',
      'commit',
      'release',
    ]);
  });

  it('looks up account currency once and saves batches in order', async () => {
    const { accounts, events, run, save } = setup();
    const csvData = rows(151);

    expect(await run({ csvData })).toEqual({ processed: 151, failed: 0 });
    expect(accounts.findOneById).toHaveBeenCalledExactlyOnceWith('account-1');
    expect(events).toEqual([
      'start',
      'save:150',
      'progress:99',
      'save:1',
      'progress:100',
      'commit',
      'release',
    ]);
    const saved = save.mock.calls.flatMap(([entities]) => entities);
    expect(saved.map(({ description }) => description)).toEqual(
      csvData.map((row) => row.Description),
    );
  });

  it('rolls back and counts all rows as failed when a later batch fails', async () => {
    const { events, run, save } = setup();
    save
      .mockImplementationOnce(save.getMockImplementation()!)
      .mockRejectedValueOnce(new Error('Insert failed on second batch'));

    const invalidRow = { ...rows(1)[0], Date: 'not-a-date' };
    expect(await run({ csvData: [...rows(151), invalidRow] })).toEqual({
      processed: 0,
      failed: 152,
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(events).toEqual([
      'start',
      'save:150',
      'progress:99',
      'rollback',
      'release',
    ]);
  });

  it('rolls back when a progress update fails', async () => {
    const { events, onProgress, run } = setup();
    onProgress.mockRejectedValueOnce(new Error('Queue unavailable'));

    expect(await run({ csvData: rows(151) })).toEqual({
      processed: 0,
      failed: 151,
    });
    expect(events).toEqual(['start', 'save:150', 'rollback', 'release']);
  });

  it('creates accounts and categories sequentially in mapping order and skips unrequested categories', async () => {
    const { accounts, categories, events, run, save } = setup();
    const createSlowly =
      (type: string) =>
      async ({ dto }: { dto: { name: string } }) => {
        events.push(`${type}:start:${dto.name}`);
        await Promise.resolve();
        events.push(`${type}:end:${dto.name}`);
        return { id: `${type}-${dto.name}` };
      };
    accounts.create.mockImplementation(createSlowly('account'));
    categories.create.mockImplementation(createSlowly('category'));

    const [row] = rows(1);
    const result = await run({
      csvData: [
        { ...row, Account: 'Checking', Date: '2024-01-02', Category: 'Food' },
        { ...row, Account: 'Savings', Category: 'Ignored' },
      ],
      accountMappings: {
        Checking: { name: 'Checking', shouldCreate: true },
        Savings: { name: 'Savings', shouldCreate: true },
      },
      categoryMappings: {
        Food: { name: 'Food', shouldCreate: true },
        Ignored: { name: 'Ignored', shouldCreate: false },
        Travel: { name: 'Travel', shouldCreate: true },
      },
    });

    expect(result).toEqual({ processed: 2, failed: 0 });
    expect(events).toEqual([
      'account:start:Checking',
      'account:end:Checking',
      'account:start:Savings',
      'account:end:Savings',
      'category:start:Food',
      'category:end:Food',
      'category:start:Travel',
      'category:end:Travel',
      'start',
      'save:2',
      'progress:100',
      'commit',
      'release',
    ]);
    const [saved] = save.mock.calls[0];
    expect(saved.map(({ categoryId }) => categoryId)).toEqual([
      'category-Food',
      null,
    ]);
  });

  /** Imports one row per amount and returns the saved amounts. */
  async function importAmounts(
    amounts: (string | number)[],
    currency: string,
    amountFormat?: DataImportRequestDto['amountFormat'],
  ) {
    const { accounts, run, save } = setup();
    accounts.findOneById.mockResolvedValue({ currency });
    const [row] = rows(1);
    const result = await run({
      amountFormat,
      csvData: amounts.map((Amount) => ({ ...row, Amount })),
    });
    const saved = save.mock.calls.flatMap(([entities]) => entities);
    return { result, amounts: saved.map(({ amount }) => amount) };
  }

  it('never saves amounts that are not finite decimals or are ambiguous', async () => {
    expect(
      await importAmounts(
        ['1e999', '1e3', '0x10', 'Infinity', 'NaN', '', '1,234', '-115,53'],
        'EUR',
      ),
    ).toEqual({ result: { processed: 1, failed: 7 }, amounts: [-115.53] });
  });

  it('reads amounts in the format of the import', async () => {
    const amounts = ['1,234', '-1,234.5', '1.234,56'];

    expect(await importAmounts(amounts, 'EUR', '1,234.56')).toEqual({
      result: { processed: 2, failed: 1 },
      amounts: [1234, -1234.5],
    });
    expect(await importAmounts(amounts, 'KWD', '1.234,56')).toEqual({
      result: { processed: 2, failed: 1 },
      amounts: [1.234, 1234.56],
    });
  });

  it.each([
    ['JPY', [100, 100]],
    ['EUR', [100, 100, 1.5, -1.25]],
    ['KWD', [100, 100, 1.5, -1.25, 1.125]],
  ])('rejects more decimals than %s has', async (currency, expected) => {
    const { amounts } = await importAmounts(
      ['100', '100,00', '1,5', '-1,25', '1,125', '1,0625'],
      currency,
      '1.234,56',
    );
    expect(amounts).toEqual(expected);
  });

  it('saves rows without an account column in the default account', async () => {
    const { run, save } = setup();

    const result = await run({
      csvData: [{ Date: '2024-01-01', Amount: '1', Description: 'Coffee' }],
      fieldMappings: {
        account: '',
        date: 'Date',
        amount: 'Amount',
        description: 'Description',
        notes: '',
        category: '',
      },
      accountMappings: {
        default: { id: 'account-1', name: 'Everyday', shouldCreate: false },
      },
    });

    expect(result).toEqual({ processed: 1, failed: 0 });
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ accountId: 'account-1', amount: 1 }),
    ]);
  });

  it('does not log uploaded values', async () => {
    const { run } = setup();
    const logged = captureLogs();
    const [row] = rows(1);

    await run({
      csvData: [
        { ...row, Account: 'SECRET-account' },
        { ...row, Date: 'SECRET-date' },
        { ...row, Amount: 'SECRET-amount' },
        { ...row, Amount: '1,234' },
      ],
    });

    expect(logged()).toContain(
      'Rejected 4 rows: unmapped_account=1, invalid_date=1, invalid_amount=1, ambiguous_amount=1',
    );
    expect(logged()).not.toMatch(/SECRET|1,234/);
  });

  it('fails when the account currency is unknown', async () => {
    await expect(importAmounts(['1'], 'ABC')).rejects.toThrow(
      'Invalid currency code',
    );
  });
});
