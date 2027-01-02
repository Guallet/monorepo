import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { ReportsService } from '../src/features/reports/reports.service';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { createTestApp, signUp, type TestApp } from './test-app';

describe('Money flow report (e2e)', () => {
  const startDate = '2026-11-01';
  const endDate = '2026-11-30';
  let app: TestApp;
  let user: Awaited<ReturnType<typeof signUp>>;
  let otherUser: Awaited<ReturnType<typeof signUp>>;

  beforeAll(async () => {
    app = await createTestApp();
    [user, otherUser] = [await signUp(app), await signUp(app)];
  });

  afterAll(async () => {
    await user?.remove();
    await otherUser?.remove();
    await app?.close();
  });

  const addAccount = (userId: string) =>
    app
      .get<Repository<Account>>(getRepositoryToken(Account))
      .save({ user_id: userId, name: 'Account', currency: 'GBP', balance: 0 });

  it('adds up the amounts of the user by currency and category', async () => {
    const categories = app.get<Repository<Category>>(
      getRepositoryToken(Category),
    );
    const category = { user_id: user.id, icon: '', colour: '' };
    const food = await categories.save({ ...category, name: 'Food' });
    const groceries = await categories.save({
      ...category,
      name: 'Groceries',
      parentId: food.id,
    });
    const [current, savings, foreign] = [
      await addAccount(user.id),
      await addAccount(user.id),
      await addAccount(otherUser.id),
    ];

    const row = (
      account: Account,
      amount: string,
      date: string,
      { currency = 'GBP', categoryId = groceries.id as string | null } = {},
    ) => ({
      accountId: account.id,
      amount: amount as unknown as number,
      categoryId,
      currency,
      date: new Date(date),
      description: 'Test',
    });
    await app
      .get<Repository<Transaction>>(getRepositoryToken(Transaction))
      .insert([
        // 0.1 + 0.2 is not 0.3 for a computer that rounds.
        row(current, '0.1', '2026-11-01T00:00:00Z'),
        row(current, '0.2', '2026-11-10T00:00:00Z', { currency: ' gbp ' }),
        row(current, '-0.25', '2026-11-10T00:00:00Z'),
        row(current, '-0.005', '2026-11-30T23:59:59Z'),
        row(current, '90071992547409.93', '2026-11-10T00:00:00Z', {
          currency: 'EUR',
          categoryId: food.id,
        }),
        row(savings, '-100', '2026-11-10T00:00:00Z', { categoryId: null }),
        // None of these counts.
        row(current, '0', '2026-11-10T00:00:00Z', { currency: 'USD' }),
        row(current, '5', '2026-10-31T23:59:59Z'),
        row(current, '5', '2026-12-01T00:00:00Z'),
        row(foreign, '5', '2026-11-10T00:00:00Z', { categoryId: null }),
      ]);

    const spentOnGroceries = {
      currency: 'GBP',
      category: { id: food.id, name: 'Food' },
      subcategory: { id: groceries.id, name: 'Groceries' },
      moneyIn: '0.3',
      moneyOut: '0.255',
    };
    const earnedOnFood = {
      currency: 'EUR',
      category: { id: food.id, name: 'Food' },
      subcategory: null,
      moneyIn: '90071992547409.93',
      moneyOut: '0',
    };
    const uncategorised = {
      currency: 'GBP',
      category: null,
      subcategory: null,
      moneyIn: '0',
      moneyOut: '100',
    };
    const getRows = async (accounts?: string[]) => {
      const report = await app
        .get(ReportsService)
        .getMoneyFlowReport({ user_id: user.id, startDate, endDate, accounts });
      return report.rows;
    };

    const all = await getRows();
    expect(all).toHaveLength(3);
    expect(all).toEqual(
      expect.arrayContaining([spentOnGroceries, earnedOnFood, uncategorised]),
    );
    expect(await getRows([savings.id])).toEqual([uncategorised]);
    expect(await getRows([foreign.id])).toEqual([]);
  });
});
