import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { Account } from 'src/features/accounts/entities/account.entity';
import { BudgetsService } from 'src/features/budgets/budgets.service';
import { Budget } from 'src/features/budgets/entities/budget.entity';
import { Category } from 'src/features/categories/entities/category.entity';
import { PropertiesService } from 'src/features/properties/properties.service';
import { getPropertyFigures } from 'src/features/properties/property-figures';
import { RegularPayment } from 'src/features/regular-payments/entities/regular-payment.entity';
import { SavingGoal } from 'src/features/saving-goals/entities/saving-goal.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { User } from 'src/features/users/entities/user.entity';
import {
  McpBudgetsQuery,
  McpSummaryQuery,
  McpTransactionsQuery,
} from './dto/mcp-data.query';
import {
  McpAccount,
  McpBudget,
  McpCategory,
  McpProfile,
  McpProperty,
  McpRegularPayment,
  McpSavingGoal,
  McpSummary,
  McpSummaryRow,
  McpTransactionPage,
} from './dto/mcp-data.models';

const DAY_MS = 86_400_000;

/**
 * Read-only views of one user's data for the MCP app. Every query is scoped by
 * the user id that `McpInternalGuard` accepted; nothing here writes.
 */
@Injectable()
export class McpDataService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Account)
    private readonly accounts: Repository<Account>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
    @InjectRepository(Budget)
    private readonly budgets: Repository<Budget>,
    @InjectRepository(SavingGoal)
    private readonly savingGoals: Repository<SavingGoal>,
    @InjectRepository(RegularPayment)
    private readonly regularPayments: Repository<RegularPayment>,
    private readonly budgetsService: BudgetsService,
    private readonly propertiesService: PropertiesService,
  ) {}

  async getProfile(userId: string): Promise<McpProfile> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      defaultCurrency: user.default_currency ?? null,
    };
  }

  async getAccounts(userId: string): Promise<McpAccount[]> {
    const accounts = await this.accounts.find({
      relations: { institution: true },
      where: { user_id: userId },
      order: { name: 'ASC' },
    });

    return accounts.map((account) => ({
      id: account.id,
      name: account.name,
      type: account.type,
      balance: String(account.balance),
      currency: account.currency,
      institution: account.institution?.name ?? null,
    }));
  }

  async getCategories(userId: string): Promise<McpCategory[]> {
    const categories = await this.categories.find({
      where: { user_id: userId },
      order: { name: 'ASC' },
    });

    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      parentId: category.parentId ?? null,
    }));
  }

  async searchTransactions(
    userId: string,
    query: McpTransactionsQuery,
  ): Promise<McpTransactionPage> {
    const builder = this.transactions
      .createQueryBuilder('transaction')
      .innerJoinAndSelect('transaction.account', 'account')
      .leftJoinAndSelect('transaction.category', 'category')
      .where('account.user_id = :userId', { userId });

    if (query.search) {
      const pattern = `%${escapeLikePattern(query.search)}%`;
      builder.andWhere(
        new Brackets((where) => {
          where
            .where(
              String.raw`transaction.description ILIKE :pattern ESCAPE '\'`,
              {
                pattern,
              },
            )
            .orWhere(String.raw`transaction.notes ILIKE :pattern ESCAPE '\'`, {
              pattern,
            });
        }),
      );
    }
    if (query.accountIds) {
      builder.andWhere('transaction.accountId IN (:...accountIds)', {
        accountIds: query.accountIds,
      });
    }
    if (query.categoryIds) {
      builder.andWhere('transaction.categoryId IN (:...categoryIds)', {
        categoryIds: query.categoryIds,
      });
    }
    if (query.uncategorized) {
      builder.andWhere('transaction.categoryId IS NULL');
    }
    if (query.minAmount !== undefined) {
      builder.andWhere('transaction.amount >= :minAmount', {
        minAmount: query.minAmount,
      });
    }
    if (query.maxAmount !== undefined) {
      builder.andWhere('transaction.amount <= :maxAmount', {
        maxAmount: query.maxAmount,
      });
    }
    applyDateRange(builder, query.startDate, query.endDate);

    const [transactions, total] = await builder
      .orderBy('transaction.date', 'DESC')
      .addOrderBy('transaction.id', 'ASC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return {
      items: transactions.map((transaction) => ({
        id: transaction.id,
        date: toIsoDate(transaction.date),
        description: transaction.description ?? null,
        notes: transaction.notes ?? null,
        amount: String(transaction.amount),
        currency: transaction.currency,
        account: { id: transaction.account.id, name: transaction.account.name },
        category: transaction.category
          ? { id: transaction.category.id, name: transaction.category.name }
          : null,
      })),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  /**
   * Income and spending totals per currency, grouped by month, category or
   * both. Spending is reported as a positive amount.
   */
  async getSummary(
    userId: string,
    query: McpSummaryQuery,
  ): Promise<McpSummary> {
    const byMonth = query.groupBy !== 'category';
    const byCategory = query.groupBy !== 'month';

    const builder = this.transactions
      .createQueryBuilder('transaction')
      .innerJoin('transaction.account', 'account')
      .select('transaction.currency', 'currency')
      .addSelect(
        'COALESCE(SUM(CASE WHEN transaction.amount > 0 THEN transaction.amount ELSE 0 END), 0)',
        'income',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN transaction.amount < 0 THEN -transaction.amount ELSE 0 END), 0)',
        'spending',
      )
      .addSelect('COUNT(*)', 'transactionCount')
      .where('account.user_id = :userId', { userId })
      .groupBy('transaction.currency')
      .orderBy('transaction.currency');

    if (byMonth) {
      const month = `to_char(date_trunc('month', transaction.date), 'YYYY-MM')`;
      builder.addSelect(month, 'month').addGroupBy(month).addOrderBy(month);
    }
    if (byCategory) {
      builder
        .addSelect('transaction.categoryId', 'categoryId')
        .addGroupBy('transaction.categoryId');
    }
    if (query.accountIds) {
      builder.andWhere('transaction.accountId IN (:...accountIds)', {
        accountIds: query.accountIds,
      });
    }
    applyDateRange(builder, query.startDate, query.endDate);

    const [rows, categories] = await Promise.all([
      builder.getRawMany<{
        currency: string;
        income: string;
        spending: string;
        transactionCount: string;
        month?: string;
        categoryId?: string | null;
      }>(),
      byCategory
        ? this.categories.find({
            select: { id: true, name: true },
            where: { user_id: userId },
          })
        : Promise.resolve([]),
    ]);
    const categoryNames = new Map(
      categories.map((category) => [category.id, category.name]),
    );

    return {
      startDate: toIsoDate(query.startDate),
      endDate: toIsoDate(query.endDate),
      groupBy: query.groupBy,
      rows: rows.map((row) => {
        const summaryRow: McpSummaryRow = {
          currency: row.currency,
          income: String(row.income),
          spending: String(row.spending),
          transactionCount: Number(row.transactionCount),
        };
        if (byMonth) {
          summaryRow.month = row.month;
        }
        if (byCategory) {
          summaryRow.category = row.categoryId
            ? {
                id: row.categoryId,
                name: categoryNames.get(row.categoryId) ?? 'Unknown',
              }
            : null;
        }
        return summaryRow;
      }),
    };
  }

  /**
   * Budgets with the spending in their categories for one month, computed by
   * `BudgetsService` so the figures match the app.
   */
  async getBudgets(
    userId: string,
    query: McpBudgetsQuery,
  ): Promise<McpBudget[]> {
    const month = query.month ?? new Date().toISOString().slice(0, 7);
    const [year, monthNumber] = month.split('-').map(Number);

    const budgets = await this.budgets.find({
      relations: { categories: true },
      where: { user_id: userId },
      order: { name: 'ASC' },
    });

    return Promise.all(
      budgets.map(async (budget) => {
        const categories = budget.categories ?? [];
        const spent = categories.length
          ? await this.budgetsService.getMonthlySpending({
              userId,
              budgetId: budget.id,
              dateRange: { year, month: monthNumber },
            })
          : 0;

        return {
          id: budget.id,
          name: budget.name,
          amount: String(budget.amount),
          currency: budget.currency,
          categories: categories.map(({ id, name }) => ({ id, name })),
          month,
          spent: String(spent),
        };
      }),
    );
  }

  async getSavingGoals(userId: string): Promise<McpSavingGoal[]> {
    const goals = await this.savingGoals.find({
      where: { userId },
      order: { name: 'ASC' },
    });

    return goals.map((goal) => ({
      id: goal.id,
      name: goal.name,
      description: goal.description ?? null,
      targetAmount: String(goal.target_amount),
      currency: goal.currency,
      targetDate: goal.target_date ? toIsoDate(goal.target_date) : null,
      priority: goal.priority ?? null,
      accountIds: goal.accounts ?? [],
    }));
  }

  async getProperties(userId: string): Promise<McpProperty[]> {
    const properties =
      await this.propertiesService.findAllUserProperties(userId);

    return properties.map((property) => {
      const figures = getPropertyFigures(property);
      return {
        id: property.id,
        name: property.name,
        currency: figures.currentValue.currency,
        currentValue: String(figures.currentValue.amount),
        valuedOn: figures.valuedOn,
        purchaseDate: property.purchase_date,
        purchasePrice: toAmount(property.purchase_price_amount),
        purchaseCosts: toAmount(property.purchase_costs_amount),
        saleDate: property.sale_date,
        salePrice: toAmount(property.sale_price_amount),
        gain: toAmount(figures.gain?.amount),
        mortgageDebt: toAmount(figures.mortgageDebt?.amount),
        equity: toAmount(figures.equity?.amount),
        mortgageAccountIds: property.mortgages.map(({ id }) => id),
      };
    });
  }

  async getRegularPayments(userId: string): Promise<McpRegularPayment[]> {
    const payments = await this.regularPayments.find({
      relations: { category: true },
      where: { user_id: userId },
      order: { name: 'ASC' },
    });

    return payments.map((payment) => ({
      id: payment.id,
      name: payment.name,
      type: payment.type,
      amount: String(payment.amount),
      currency: payment.currency,
      cadence: payment.cadence,
      startDate: payment.startDate ? toIsoDate(payment.startDate) : null,
      category: payment.category
        ? { id: payment.category.id, name: payment.category.name }
        : null,
    }));
  }
}

/** Inclusive date range: `endDate` covers the whole day. */
const applyDateRange = (
  builder: SelectQueryBuilder<Transaction>,
  startDate?: Date,
  endDate?: Date,
): void => {
  if (startDate) {
    builder.andWhere('transaction.date >= :startDate', { startDate });
  }
  if (endDate) {
    builder.andWhere('transaction.date < :endExclusive', {
      endExclusive: new Date(endDate.getTime() + DAY_MS),
    });
  }
};

export const escapeLikePattern = (value: string): string =>
  value.replace(/[\\%_]/g, (character) => `\\${character}`);

const toAmount = (value: number | null | undefined): string | null =>
  value == null ? null : String(value);

const toIsoDate = (value: Date | string): string =>
  new Date(value).toISOString().slice(0, 10);
