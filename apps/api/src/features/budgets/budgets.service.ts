import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Budget } from './entities/budget.entity';
import { And, In, LessThan, MoreThanOrEqual, Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { lockUserCategories } from '../categories/category-lock';
import { InjectRepository } from '@nestjs/typeorm';
import { Transaction } from '../transactions/entities/transaction.entity';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';
import { removeEntity } from 'src/database/remove-entity';

@Injectable()
export class BudgetsService {
  private readonly logger = new Logger(BudgetsService.name);

  constructor(
    @InjectRepository(Budget)
    private readonly repository: Repository<Budget>,
    @InjectRepository(Transaction)
    private readonly transactionRepository: Repository<Transaction>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  async findAllForUser(user_id: string) {
    return await this.repository.find({
      relations: {
        categories: true,
      },
      where: { user_id },
    });
  }

  async findOneForUser({ userId, id }: { userId: string; id: string }) {
    const budget = await this.repository.findOne({
      relations: {
        categories: true,
      },
      where: { id: id, user_id: userId },
    });
    if (!budget) {
      throw new NotFoundException();
    }
    return budget;
  }

  async getBudgetTransactions({
    userId,
    budgetId,
    dateRange,
  }: {
    userId: string;
    budgetId: string;
    dateRange: { month: number; year: number };
  }): Promise<Transaction[]> {
    const { transactions } = await this.findBudgetTransactions({
      userId,
      budgetId,
      dateRange,
    });
    return transactions;
  }

  /**
   * Money spent in the budget's categories during the month: outgoing
   * transactions in the budget's own currency. Amounts in other currencies
   * cannot be added to the budget without conversion, so they are left out.
   */
  async getMonthlySpending({
    userId,
    budgetId,
    dateRange,
  }: {
    userId: string;
    budgetId: string;
    dateRange: { month: number; year: number };
  }): Promise<number> {
    const { budget, transactions } = await this.findBudgetTransactions({
      userId,
      budgetId,
      dateRange,
    });

    return transactions
      .filter((transaction) => transaction.currency === budget.currency)
      .reduce(
        (acc, transaction) => acc + Math.max(0, -Number(transaction.amount)),
        0,
      );
  }

  private async findBudgetTransactions({
    userId,
    budgetId,
    dateRange,
  }: {
    userId: string;
    budgetId: string;
    dateRange: { month: number; year: number };
  }): Promise<{ budget: Budget; transactions: Transaction[] }> {
    this.logger.debug(
      `Getting transactions for budget ${budgetId} with date range ${JSON.stringify(dateRange)}`,
    );

    const budget = await this.repository.findOne({
      relations: {
        categories: true,
      },
      where: { id: budgetId, user_id: userId },
    });

    if (!budget) {
      throw new NotFoundException();
    }

    if (budget.categories.length === 0) {
      throw new InternalServerErrorException('Budget has no categories');
    }

    // The month of the transaction's own date (UTC), not when it was
    // imported. The public API uses one-based months, while JavaScript Date
    // uses zero-based months.
    const from = new Date(Date.UTC(dateRange.year, dateRange.month - 1, 1));
    const to = new Date(Date.UTC(dateRange.year, dateRange.month, 1));

    const transactions = await this.transactionRepository.find({
      relations: {
        account: true,
        category: true,
      },
      where: {
        account: { user_id: userId },
        categoryId: In(budget.categories.map((category) => category.id)),
        date: And(MoreThanOrEqual(from), LessThan(to)),
      },
    });

    this.logger.debug(
      `Found ${transactions.length} transactions for budget ${budgetId} in date range ${from.toISOString()} to ${to.toISOString()}`,
    );
    return { budget, transactions };
  }

  async createBudgetForUser({
    userId,
    createBudgetDto,
  }: {
    userId: string;
    createBudgetDto: CreateBudgetDto;
  }): Promise<Budget> {
    if (createBudgetDto.categories.length === 0) {
      throw new BadRequestException('Categories cannot be empty');
    }

    return this.withCategoryLock(userId, async (budgets, categories) => {
      await this.validateCategories(
        categories,
        userId,
        createBudgetDto.categories,
      );
      const budget = budgets.create({
        ...createBudgetDto,
        user_id: userId,
        categories: createBudgetDto.categories.map((id) => ({ id })),
      });
      return budgets.save(budget);
    });
  }

  async updateBudgetForUser({
    userId,
    budgetId,
    updateBudgetDto,
  }: {
    userId: string;
    budgetId: string;
    updateBudgetDto: UpdateBudgetDto;
  }): Promise<Budget> {
    return this.withCategoryLock(userId, async (budgets, categories) => {
      const existingBudget = await budgets.findOne({
        // The response lists the categories, changed or not.
        relations: { categories: true },
        where: { id: budgetId, user_id: userId },
      });

      if (!existingBudget) {
        throw new NotFoundException();
      }

      const categoryIds =
        updateBudgetDto.categories && updateBudgetDto.categories.length > 0
          ? updateBudgetDto.categories
          : undefined;
      if (categoryIds)
        await this.validateCategories(categories, userId, categoryIds);

      return budgets.save({
        ...existingBudget,
        name: updateBudgetDto.name ?? existingBudget.name,
        amount: updateBudgetDto.amount ?? existingBudget.amount,
        currency: updateBudgetDto.currency ?? existingBudget.currency,
        colour: updateBudgetDto.colour ?? existingBudget.colour,
        icon: updateBudgetDto.icon ?? existingBudget.icon,
        ...(categoryIds && {
          categories: categoryIds.map((id) => ({ id })),
        }),
      });
    });
  }

  /** Budgets may only reference the user's own, existing categories. */
  private async validateCategories(
    categories: Repository<Category>,
    userId: string,
    categoryIds: string[],
  ) {
    const ids = [...new Set(categoryIds)];
    const found = await categories.countBy({ user_id: userId, id: In(ids) });
    if (found !== ids.length) {
      throw new BadRequestException('Category not found');
    }
  }

  /**
   * Runs a budget write in one transaction that holds the user's category
   * lock, so a concurrent category delete cannot miss the new association.
   */
  private withCategoryLock<T>(
    userId: string,
    operation: (
      budgets: Repository<Budget>,
      categories: Repository<Category>,
    ) => Promise<T>,
  ): Promise<T> {
    return this.repository.manager.transaction(async (manager) => {
      await lockUserCategories(manager, userId);
      // withRepository binds the injected repositories to this transaction.
      return operation(
        manager.withRepository(this.repository),
        manager.withRepository(this.categoryRepository),
      );
    });
  }

  async deleteBudgetForUser({
    userId,
    budgetId,
  }: {
    userId: string;
    budgetId: string;
  }): Promise<Budget> {
    const budget = await this.repository.findOne({
      relations: {
        categories: true,
      },
      where: { id: budgetId, user_id: userId },
    });

    if (!budget) {
      throw new NotFoundException();
    }

    return removeEntity(this.repository, budget);
  }
}
