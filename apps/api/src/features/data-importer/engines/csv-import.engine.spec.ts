import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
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

  const save = vi.fn(async (entities: SavedTransaction[]) => {
    events.push(`save:${entities.length}`);
    return entities;
  });
  const onProgress = vi.fn(async (percent: number) => {
    // Without this, the events look the same if the engine doesn't wait.
    await Promise.resolve();
    events.push(`progress:${percent}`);
  });
  const manager = { getRepository: () => ({ save }) };
  const transaction = vi.fn(
    async (work: (value: typeof manager) => Promise<unknown>) => {
      events.push('start');
      try {
        const result = await work(manager);
        events.push('commit');
        return result;
      } catch (error) {
        events.push('rollback');
        throw error;
      }
    },
  );
  const accounts = {
    create: vi.fn(),
    getUserAccount: vi.fn(async (_userId: string, id: string) => ({
      id,
      currency: 'EUR',
    })),
  };
  const categories = {
    create: vi.fn(async ({ dto }: { dto: { name: string } }) => ({
      id: `category-${dto.name}`,
    })),
    removeUserCategory: vi.fn(),
  };

  const engine = new CsvImportEngine(
    { transaction } as unknown as DataSource,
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
    events,
    manager,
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
    categories.create.mockRejectedValue(
      new BadRequestException('Category creation failed'),
    );

    await expect(
      run({
        categoryMappings: {
          Groceries: { name: 'Groceries', shouldCreate: true },
        },
      }),
    ).rejects.toThrow(
      'Category mapping for "Groceries" could not be created: Category creation failed',
    );
  });

  it('looks up mapped accounts within the importing user scope', async () => {
    const { accounts, events, run } = setup();
    accounts.getUserAccount.mockRejectedValue(new NotFoundException());

    await expect(
      run({
        accountMappings: {
          Foreign: { id: 'account-2', name: 'Foreign', shouldCreate: false },
        },
      }),
    ).rejects.toThrow(NotFoundException);
    expect(accounts.getUserAccount).toHaveBeenCalledWith('user-1', 'account-2');
    expect(events).toEqual([]);
  });

  it('saves nothing for empty input', async () => {
    const { onProgress, run, save } = setup();

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(save).not.toHaveBeenCalled();
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('saves an exact single batch and reports 100% progress', async () => {
    const { events, run } = setup();

    expect(await run({ csvData: rows(150) })).toEqual({
      processed: 150,
      failed: 0,
    });
    expect(events).toEqual(['start', 'save:150', 'progress:100', 'commit']);
  });

  it('looks up account currency once and saves batches in order', async () => {
    const { accounts, events, run, save } = setup();
    const csvData = rows(151);

    expect(await run({ csvData })).toEqual({ processed: 151, failed: 0 });
    expect(accounts.getUserAccount).toHaveBeenCalledExactlyOnceWith(
      'user-1',
      'account-1',
    );
    expect(events).toEqual([
      'start',
      'save:150',
      'progress:99',
      'save:1',
      'progress:100',
      'commit',
    ]);
    const saved = save.mock.calls.flatMap(([entities]) => entities);
    expect(saved.map(({ description }) => description)).toEqual(
      csvData.map((row) => row.Description),
    );
  });

  it('rolls back and fails when a later batch fails', async () => {
    const { events, run, save } = setup();
    save
      .mockImplementationOnce(save.getMockImplementation()!)
      .mockRejectedValueOnce(new Error('Insert failed on second batch'));

    await expect(run({ csvData: rows(151) })).rejects.toThrow(
      'Insert failed on second batch',
    );
    expect(save).toHaveBeenCalledTimes(2);
    expect(events).toEqual(['start', 'save:150', 'progress:99', 'rollback']);
  });

  it('removes the new categories of a failed import', async () => {
    const { categories, run, save } = setup();
    save.mockRejectedValue(new Error('Insert failed'));
    // In use by now: the others go anyway.
    categories.removeUserCategory.mockRejectedValueOnce(
      new ConflictException('In use'),
    );

    await expect(
      run({
        csvData: rows(1),
        categoryMappings: {
          Food: { name: 'Food', shouldCreate: true },
          Ignored: { name: 'Ignored', shouldCreate: false },
          Travel: { name: 'Travel', shouldCreate: true },
        },
      }),
    ).rejects.toThrow('Insert failed');
    const options = { user_id: 'user-1', keepIfAssigned: true };
    expect(categories.removeUserCategory.mock.calls).toEqual([
      [{ ...options, category_id: 'category-Food' }],
      [{ ...options, category_id: 'category-Travel' }],
    ]);
  });

  it('rolls back and fails when a progress update fails', async () => {
    const { events, onProgress, run } = setup();
    onProgress.mockRejectedValueOnce(new Error('Queue unavailable'));

    await expect(run({ csvData: rows(151) })).rejects.toThrow(
      'Queue unavailable',
    );
    expect(events).toEqual(['start', 'save:150', 'rollback']);
  });

  it('creates accounts and categories sequentially in mapping order and skips unrequested categories', async () => {
    const { accounts, categories, events, manager, run, save } = setup();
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
      'category:start:Food',
      'category:end:Food',
      'category:start:Travel',
      'category:end:Travel',
      'start',
      'account:start:Checking',
      'account:end:Checking',
      'account:start:Savings',
      'account:end:Savings',
      'save:2',
      'progress:100',
      'commit',
    ]);
    expect(accounts.create).toHaveBeenCalledWith(
      expect.objectContaining({ manager }),
    );
    expect(categories.removeUserCategory).not.toHaveBeenCalled();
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
    accounts.getUserAccount.mockResolvedValue({ id: 'account-1', currency });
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

  it('saves rows with a blank account in the default account', async () => {
    const { accounts, run, save } = setup();
    const [row] = rows(1);

    await expect(
      run({
        csvData: ['', '  ', null].map((Account) => ({ ...row, Account })),
        accountMappings: {
          default: { id: 'account-2', name: 'Savings', shouldCreate: false },
        },
      }),
    ).resolves.toEqual({ processed: 3, failed: 0 });
    expect(accounts.create).not.toHaveBeenCalled();
    expect(save.mock.calls[0][0]).toEqual(
      Array(3).fill(expect.objectContaining({ accountId: 'account-2' })),
    );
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
