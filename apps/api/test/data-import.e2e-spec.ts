import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import type { DataImportRequestDto } from '../src/features/data-importer/dto/data-import-request.dto';
import { CsvImportEngine } from '../src/features/data-importer/engines/csv-import.engine';
import { JsonImportEngine } from '../src/features/data-importer/engines/json-import.engine';
import { OfeImportEngine } from '../src/features/data-importer/engines/ofe-import.engine';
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
const json = (...descriptions: string[]): DataImportRequestDto => ({
  format: 'json',
  jsonContent: JSON.stringify(
    descriptions.map((description) => ({
      amount: 1,
      date: '2026-01-01',
      description,
    })),
  ),
});
const ofe = (...descriptions: string[]): DataImportRequestDto => ({
  format: 'ofe',
  ofeContent: descriptions
    .map(
      (name) =>
        `<STMTTRN><DTPOSTED>20260101<TRNAMT>1.00<NAME>${name}</STMTTRN>`,
    )
    .join(''),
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

  it.each([
    { name: 'CSV', engine: CsvImportEngine, file: csv, newCategories: 1 },
    { name: 'JSON', engine: JsonImportEngine, file: json, newCategories: 0 },
    { name: 'OFX', engine: OfeImportEngine, file: ofe, newCategories: 0 },
  ])(
    'imports all of a $name file or nothing',
    async ({ engine, file, newCategories }) => {
      const before = await count();

      await expect(
        app.get(engine).execute(user.id, file('Coffee', REFUSED)),
      ).rejects.toThrow('invalid byte sequence');
      expect(await count()).toEqual(before);

      await expect(
        app.get(engine).execute(user.id, file('Coffee', 'Tea')),
      ).resolves.toEqual({ processed: 2, failed: 0 });
      expect(await count()).toEqual({
        accounts: before.accounts + 1,
        categories: before.categories + newCategories,
        transactions: before.transactions + 2,
      });
    },
  );
});
