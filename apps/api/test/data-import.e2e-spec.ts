import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import type { DataImportRequestDto } from '../src/features/data-importer/dto/data-import-request.dto';
import { CsvImportEngine } from '../src/features/data-importer/engines/csv-import.engine';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { createTestApp, signUp, type TestApp } from './test-app';

/** PostgreSQL can't store it, so that the last row fails. */
const REFUSED = 'Refused\u0000';

const csvRow = (Description: string) => ({
  Account: 'Travel',
  Amount: '1',
  Category: 'Flights',
  Date: '2026-01-01',
  Description,
});
const csv = (...descriptions: string[]): DataImportRequestDto => ({
  format: 'csv',
  csvData: descriptions.map(csvRow),
  fieldMappings: {
    account: 'Account',
    amount: 'Amount',
    category: 'Category',
    date: 'Date',
    description: 'Description',
    notes: '',
  },
  accountMappings: { Travel: { name: 'Travel', shouldCreate: true } },
  categoryMappings: { Flights: { name: 'Flights', shouldCreate: true } },
});

describe('Data import (e2e)', () => {
  let app: TestApp;
  let user: Awaited<ReturnType<typeof signUp>>;

  beforeAll(async () => {
    app = await createTestApp();
    user = await signUp(app);
  });

  afterAll(async () => {
    await user?.remove();
    await app?.close();
  });

  const count = async () => ({
    accounts: await app
      .get<Repository<Account>>(getRepositoryToken(Account))
      .countBy({ user_id: user.id }),
    categories: await app
      .get<Repository<Category>>(getRepositoryToken(Category))
      .countBy({ user_id: user.id }),
    transactions: await app
      .get<Repository<Transaction>>(getRepositoryToken(Transaction))
      .countBy({ account: { user_id: user.id } }),
  });

  it('imports all of a CSV file or nothing', async () => {
    const engine = app.get(CsvImportEngine);
    const before = await count();

    await expect(
      engine.execute(user.id, csv('Coffee', REFUSED)),
    ).rejects.toThrow('invalid byte sequence');
    expect(await count()).toEqual(before);

    await expect(
      engine.execute(user.id, csv('Coffee', 'Tea')),
    ).resolves.toEqual({ processed: 2, failed: 0 });
    expect(await count()).toEqual({
      accounts: before.accounts + 1,
      categories: before.categories + 1,
      transactions: before.transactions + 2,
    });
  });

  it('keeps a new category that the user gave to a transaction meanwhile', async () => {
    const categories = app.get<Repository<Category>>(
      getRepositoryToken(Category),
    );
    const transactions = app.get<Repository<Transaction>>(
      getRepositoryToken(Transaction),
    );
    const { id } = await transactions.findOneByOrFail({
      account: { user_id: user.id },
    });
    const byName = (name: string) => ({ user_id: user.id, name });

    await expect(
      app.get(CsvImportEngine).execute(
        user.id,
        {
          ...csv('Coffee'),
          categoryMappings: {
            Hotels: { name: 'Hotels', shouldCreate: true },
            Trains: { name: 'Trains', shouldCreate: true },
          },
        },
        async () => {
          const { id: categoryId } = await categories.findOneByOrFail(
            byName('Hotels'),
          );
          await transactions.update(id, { categoryId });
          throw new Error('Too late');
        },
      ),
    ).rejects.toThrow('Too late');

    const kept = await categories.findOneBy(byName('Hotels'));
    expect(kept).not.toBeNull();
    expect(await transactions.findOneBy({ id })).toMatchObject({
      categoryId: kept?.id,
    });
    expect(await categories.findOneBy(byName('Trains'))).toBeNull();
  });
});
