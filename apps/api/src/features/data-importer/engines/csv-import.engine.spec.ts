import { NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import type { AccountsService } from '../../accounts/accounts.service';
import type { CategoriesService } from '../../categories/categories.service';
import type { UsersService } from '../../users/users.service';
import { CsvImportEngine } from './csv-import.engine';

describe('CsvImportEngine', () => {
  it('stops creating accounts after a mapping fails', async () => {
    const create = vi
      .fn()
      .mockRejectedValue(new Error('Account creation failed'));
    const engine = new CsvImportEngine(
      {} as DataSource,
      { create } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );

    await expect(
      engine.execute('user-1', {
        format: 'csv',
        csvData: [],
        fieldMappings: {
          account: 'Account',
          date: 'Date',
          amount: 'Amount',
          description: 'Description',
          notes: '',
          category: '',
        },
        accountMappings: {
          First: { name: 'First', shouldCreate: true },
          Second: { name: 'Second', shouldCreate: true },
        },
        categoryMappings: {},
      }),
    ).rejects.toThrow('Account creation failed');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('fails the import when a requested category cannot be created', async () => {
    const createAccount = vi.fn().mockResolvedValue({ id: 'account-1' });
    const createCategory = vi
      .fn()
      .mockRejectedValue(new Error('Category creation failed'));
    const engine = new CsvImportEngine(
      {} as DataSource,
      { create: createAccount } as unknown as AccountsService,
      { create: createCategory } as unknown as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );

    await expect(
      engine.execute('user-1', {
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
        accountMappings: { First: { name: 'First', shouldCreate: true } },
        categoryMappings: {
          Groceries: { name: 'Groceries', shouldCreate: true },
        },
      }),
    ).rejects.toThrow(
      'Category mapping for "Groceries" could not be created: Category creation failed',
    );
  });

  it('looks up account currency once and saves batches in order', async () => {
    const events: string[] = [];
    const save = vi.fn().mockImplementation(async (entities: unknown[]) => {
      events.push(`save:${entities.length}`);
      return entities;
    });
    const queryRunner = {
      connect: vi.fn(),
      startTransaction: vi.fn(),
      commitTransaction: vi.fn().mockImplementation(() => {
        events.push('commit');
      }),
      rollbackTransaction: vi.fn(),
      release: vi.fn(),
      manager: { getRepository: vi.fn().mockReturnValue({ save }) },
    };
    const findOneById = vi.fn();
    const getUserAccount = vi
      .fn()
      .mockResolvedValue({ id: 'account-1', currency: 'EUR' });
    const engine = new CsvImportEngine(
      {
        createQueryRunner: vi.fn().mockReturnValue(queryRunner),
      } as unknown as DataSource,
      {
        findOneById,
        getUserAccount,
      } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );
    const onProgress = vi.fn().mockImplementation(async (percent: number) => {
      events.push(`progress:${percent}`);
    });

    const result = await engine.execute(
      'user-1',
      {
        format: 'csv',
        csvData: Array.from({ length: 151 }, (_, index) => ({
          Account: 'Everyday',
          Date: '2024-01-01',
          Amount: String(index + 1),
          Description: `Transaction ${index + 1}`,
        })),
        fieldMappings: {
          account: 'Account',
          date: 'Date',
          amount: 'Amount',
          description: 'Description',
          notes: '',
          category: '',
        },
        accountMappings: {
          Everyday: { id: 'account-1', name: 'Everyday', shouldCreate: false },
        },
        categoryMappings: {},
      },
      onProgress,
    );

    expect(result).toEqual({ processed: 151, failed: 0 });
    expect(getUserAccount).toHaveBeenCalledExactlyOnceWith(
      'user-1',
      'account-1',
    );
    expect(findOneById).not.toHaveBeenCalled();
    expect(events).toEqual([
      'save:150',
      'progress:99',
      'save:1',
      'progress:100',
      'commit',
    ]);
    expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledOnce();
  });

  it('looks up mapped accounts within the importing user scope', async () => {
    const getUserAccount = vi.fn().mockRejectedValue(new NotFoundException());
    const findOneById = vi.fn();
    const engine = new CsvImportEngine(
      {} as DataSource,
      { getUserAccount, findOneById } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );

    await expect(
      engine.execute('user-1', {
        format: 'csv',
        csvData: [],
        fieldMappings: {
          account: 'Account',
          date: 'Date',
          amount: 'Amount',
          description: 'Description',
          notes: '',
          category: '',
        },
        accountMappings: {
          Foreign: { id: 'account-2', name: 'Foreign', shouldCreate: false },
        },
        categoryMappings: {},
      }),
    ).rejects.toThrow(NotFoundException);
    expect(getUserAccount).toHaveBeenCalledWith('user-1', 'account-2');
    expect(findOneById).not.toHaveBeenCalled();
  });

  it('skips starting a transaction for empty input', async () => {
    const createQueryRunner = vi.fn();
    const onProgress = vi.fn();
    const engine = new CsvImportEngine(
      { createQueryRunner } as unknown as DataSource,
      {
        findOneById: vi.fn().mockResolvedValue({ currency: 'EUR' }),
        getUserAccount: vi.fn().mockResolvedValue({ id: 'account-1' }),
      } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );

    const result = await engine.execute(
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
          category: '',
        },
        accountMappings: {
          Everyday: { id: 'account-1', name: 'Everyday', shouldCreate: false },
        },
        categoryMappings: {},
      },
      onProgress,
    );

    expect(result).toEqual({ processed: 0, failed: 0 });
    expect(createQueryRunner).not.toHaveBeenCalled();
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('saves an exact single batch and reports 100% progress', async () => {
    const events: string[] = [];
    const save = vi.fn().mockImplementation(async (entities: unknown[]) => {
      events.push(`save:${entities.length}`);
      return entities;
    });
    const queryRunner = {
      connect: vi.fn(),
      startTransaction: vi.fn(),
      commitTransaction: vi.fn().mockImplementation(() => {
        events.push('commit');
      }),
      rollbackTransaction: vi.fn(),
      release: vi.fn(),
      manager: { getRepository: vi.fn().mockReturnValue({ save }) },
    };
    const engine = new CsvImportEngine(
      {
        createQueryRunner: vi.fn().mockReturnValue(queryRunner),
      } as unknown as DataSource,
      {
        findOneById: vi.fn().mockResolvedValue({ currency: 'EUR' }),
        getUserAccount: vi.fn().mockResolvedValue({ id: 'account-1' }),
      } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );
    const onProgress = vi.fn().mockImplementation(async (percent: number) => {
      events.push(`progress:${percent}`);
    });

    const result = await engine.execute(
      'user-1',
      {
        format: 'csv',
        csvData: Array.from({ length: 150 }, (_, index) => ({
          Account: 'Everyday',
          Date: '2024-01-01',
          Amount: String(index + 1),
          Description: `Transaction ${index + 1}`,
        })),
        fieldMappings: {
          account: 'Account',
          date: 'Date',
          amount: 'Amount',
          description: 'Description',
          notes: '',
          category: '',
        },
        accountMappings: {
          Everyday: { id: 'account-1', name: 'Everyday', shouldCreate: false },
        },
        categoryMappings: {},
      },
      onProgress,
    );

    expect(result).toEqual({ processed: 150, failed: 0 });
    expect(events).toEqual(['save:150', 'progress:100', 'commit']);
    expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledOnce();
  });

  it('rolls back and counts all rows as failed when a later batch fails', async () => {
    const events: string[] = [];
    const save = vi
      .fn()
      .mockImplementationOnce(async (entities: unknown[]) => {
        events.push(`save:${entities.length}`);
        return entities;
      })
      .mockImplementationOnce(async (entities: unknown[]) => {
        events.push(`save:${entities.length}:fail`);
        throw new Error('Insert failed on second batch');
      });
    const queryRunner = {
      connect: vi.fn(),
      startTransaction: vi.fn(),
      commitTransaction: vi.fn().mockImplementation(() => {
        events.push('commit');
      }),
      rollbackTransaction: vi.fn().mockImplementation(() => {
        events.push('rollback');
      }),
      release: vi.fn().mockImplementation(() => {
        events.push('release');
      }),
      manager: { getRepository: vi.fn().mockReturnValue({ save }) },
    };
    const engine = new CsvImportEngine(
      {
        createQueryRunner: vi.fn().mockReturnValue(queryRunner),
      } as unknown as DataSource,
      {
        findOneById: vi.fn().mockResolvedValue({ currency: 'EUR' }),
        getUserAccount: vi.fn().mockResolvedValue({ id: 'account-1' }),
      } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );
    const onProgress = vi.fn().mockImplementation(async (percent: number) => {
      events.push(`progress:${percent}`);
    });

    const result = await engine.execute(
      'user-1',
      {
        format: 'csv',
        csvData: [
          ...Array.from({ length: 151 }, (_, index) => ({
            Account: 'Everyday',
            Date: '2024-01-01',
            Amount: String(index + 1),
            Description: `Transaction ${index + 1}`,
          })),
          {
            Account: 'Everyday',
            Date: 'not-a-date',
            Amount: '10',
            Description: 'Invalid row',
          },
        ],
        fieldMappings: {
          account: 'Account',
          date: 'Date',
          amount: 'Amount',
          description: 'Description',
          notes: '',
          category: '',
        },
        accountMappings: {
          Everyday: { id: 'account-1', name: 'Everyday', shouldCreate: false },
        },
        categoryMappings: {},
      },
      onProgress,
    );

    expect(result).toEqual({ processed: 0, failed: 152 });
    expect(events).toEqual([
      'save:150',
      'progress:99',
      'save:1:fail',
      'rollback',
      'release',
    ]);
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
  });

  it('creates accounts and categories sequentially in mapping order and skips unrequested categories', async () => {
    const events: string[] = [];
    const savedCategories: (string | null)[] = [];
    const save = vi
      .fn()
      .mockImplementation(async (entities: { categoryId: string | null }[]) => {
        savedCategories.push(...entities.map((entity) => entity.categoryId));
        return entities;
      });
    const queryRunner = {
      connect: vi.fn(),
      startTransaction: vi.fn(),
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
      release: vi.fn(),
      manager: { getRepository: vi.fn().mockReturnValue({ save }) },
    };
    const engine = new CsvImportEngine(
      {
        createQueryRunner: vi.fn().mockReturnValue(queryRunner),
      } as unknown as DataSource,
      {
        findOneById: vi.fn().mockResolvedValue({ currency: 'EUR' }),
        create: vi
          .fn()
          .mockImplementation(async ({ dto }: { dto: { name: string } }) => {
            events.push(`account:start:${dto.name}`);
            await Promise.resolve();
            events.push(`account:end:${dto.name}`);
            return { id: `acc-${dto.name}` };
          }),
      } as unknown as AccountsService,
      {
        create: vi
          .fn()
          .mockImplementation(async ({ dto }: { dto: { name: string } }) => {
            events.push(`category:start:${dto.name}`);
            await Promise.resolve();
            events.push(`category:end:${dto.name}`);
            return { id: `cat-${dto.name}` };
          }),
      } as unknown as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue(null),
      } as unknown as UsersService,
    );

    const result = await engine.execute('user-1', {
      format: 'csv',
      csvData: [
        {
          Account: 'Checking',
          Date: '2024-01-02',
          Amount: '10',
          Description: 'Lunch',
          Category: 'Food',
        },
        {
          Account: 'Savings',
          Date: '2024-01-01',
          Amount: '20',
          Description: 'Misc',
          Category: 'Ignored',
        },
      ],
      fieldMappings: {
        account: 'Account',
        date: 'Date',
        amount: 'Amount',
        description: 'Description',
        notes: '',
        category: 'Category',
      },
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
    ]);
    expect(savedCategories).toEqual(['cat-Food', null]);
  });

  it('reuses mapped account currencies across repeated mappings and multiple currencies without calling findOneById', async () => {
    const savedRows: { accountId: string; currency: string }[] = [];
    const save = vi
      .fn()
      .mockImplementation(
        async (entities: { accountId: string; currency: string }[]) => {
          savedRows.push(
            ...entities.map((entity) => ({
              accountId: entity.accountId,
              currency: entity.currency,
            })),
          );
          return entities;
        },
      );
    const queryRunner = {
      connect: vi.fn(),
      startTransaction: vi.fn(),
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
      release: vi.fn(),
      manager: { getRepository: vi.fn().mockReturnValue({ save }) },
    };
    const findOneById = vi.fn();
    const getUserAccount = vi
      .fn()
      .mockImplementation(async (_userId: string, id: string) => {
        if (id === 'acc-eur') return { id, currency: 'EUR' };
        if (id === 'acc-usd') return { id, currency: 'USD' };
        return { id, currency: '' };
      });
    const createAccount = vi
      .fn()
      .mockResolvedValue({ id: 'acc-created', currency: 'JPY' });
    const engine = new CsvImportEngine(
      {
        createQueryRunner: vi.fn().mockReturnValue(queryRunner),
      } as unknown as DataSource,
      {
        findOneById,
        getUserAccount,
        create: createAccount,
      } as unknown as AccountsService,
      {} as CategoriesService,
      {
        findUserData: vi.fn().mockResolvedValue({ default_currency: 'GBP' }),
      } as unknown as UsersService,
    );

    const result = await engine.execute('user-1', {
      format: 'csv',
      csvData: [
        {
          Account: 'CheckingMain',
          Date: '2024-01-05',
          Amount: '10',
          Description: 'EUR main',
        },
        {
          Account: 'CheckingAlias',
          Date: '2024-01-04',
          Amount: '20',
          Description: 'EUR alias',
        },
        {
          Account: 'UsdCard',
          Date: '2024-01-03',
          Amount: '30',
          Description: 'USD card',
        },
        {
          Account: 'NoCurrency',
          Date: '2024-01-02',
          Amount: '40',
          Description: 'Fallback currency',
        },
        {
          Account: 'FreshAccount',
          Date: '2024-01-01',
          Amount: '50',
          Description: 'Created account',
        },
      ],
      fieldMappings: {
        account: 'Account',
        date: 'Date',
        amount: 'Amount',
        description: 'Description',
        notes: '',
        category: '',
      },
      accountMappings: {
        CheckingMain: {
          id: 'acc-eur',
          name: 'Checking Main',
          shouldCreate: false,
        },
        CheckingAlias: {
          id: 'acc-eur',
          name: 'Checking Alias',
          shouldCreate: false,
        },
        UsdCard: { id: 'acc-usd', name: 'USD Card', shouldCreate: false },
        NoCurrency: {
          id: 'acc-fallback',
          name: 'No Currency',
          shouldCreate: false,
        },
        FreshAccount: { name: 'Fresh', shouldCreate: true },
      },
      categoryMappings: {},
    });

    expect(result).toEqual({ processed: 5, failed: 0 });
    expect(findOneById).not.toHaveBeenCalled();
    expect(getUserAccount).toHaveBeenCalledTimes(3);
    expect(getUserAccount).toHaveBeenNthCalledWith(1, 'user-1', 'acc-eur');
    expect(getUserAccount).toHaveBeenNthCalledWith(2, 'user-1', 'acc-usd');
    expect(getUserAccount).toHaveBeenNthCalledWith(3, 'user-1', 'acc-fallback');
    expect(createAccount).toHaveBeenCalledOnce();
    expect(savedRows).toEqual([
      { accountId: 'acc-eur', currency: 'EUR' },
      { accountId: 'acc-eur', currency: 'EUR' },
      { accountId: 'acc-usd', currency: 'USD' },
      { accountId: 'acc-fallback', currency: 'GBP' },
      { accountId: 'acc-created', currency: 'JPY' },
    ]);
  });
});
