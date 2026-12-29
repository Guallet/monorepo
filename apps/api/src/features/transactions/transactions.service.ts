import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  In,
  IsNull,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { Transaction } from './entities/transaction.entity';
import { InboxTransaction } from './entities/inbox-transaction.model';
import { TransactionSuggestion } from '../classification/entities/transaction-suggestion.entity';
import { SuggestionDto } from '../classification/dto/classification.dto';
import { Account } from '../accounts/entities/account.entity';
import { Category } from '../categories/entities/category.entity';
import { CategorizationRule } from '../rules/entities/categorization-rule.entity';
import {
  CategorizationRule as DomainCategorizationRule,
  evaluateRule,
} from '../rules/engine';
import { toDomainRule } from '../rules/rule.mapper';
import { removeEntity } from 'src/database/remove-entity';

export type TransactionTotals = {
  currency: string;
  income: number;
  spending: number;
};

@Injectable()
export class TransactionsService {
  private readonly logger = new Logger(TransactionsService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly repository: Repository<Transaction>,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(CategorizationRule)
    private readonly rulesRepository: Repository<CategorizationRule>,
  ) {}

  private async validateCategory(userId: string, categoryId?: string | null) {
    if (!categoryId) return;
    const category = await this.categoryRepository.findOneBy({
      id: categoryId,
      user_id: userId,
    });
    if (!category) throw new BadRequestException('Category not found');
  }

  async findUserTransaction({
    userId,
    transactionId,
  }: {
    userId: string;
    transactionId: string;
  }): Promise<Transaction> {
    const entity = await this.repository.findOne({
      relations: { account: true, category: true },
      where: {
        id: transactionId,
        account: { user_id: userId },
      },
    });

    if (!entity) {
      throw new NotFoundException('Transaction not found');
    }
    return entity;
  }

  // get total transactions count for a user, with query filters
  async getUserTransactionsCount({
    userId,
    filters: { accounts, categories, startDate, endDate },
  }: {
    userId: string;
    filters: {
      accounts?: string[];
      categories?: string[];
      startDate?: Date;
      endDate?: Date;
    };
  }): Promise<number> {
    if (accounts?.length === 0) {
      throw new BadRequestException('Accounts cannot be empty');
    }

    return await this.repository.count({
      where: {
        account: { user_id: userId },
        ...(accounts && { accountId: In(accounts) }),
        ...(categories && { categoryId: In(categories) }),
        ...(startDate && endDate && { date: Between(startDate, endDate) }),
      },
    });
  }

  async getUserTransactionsInbox({
    userId,
    page = 1,
    pageSize = 50,
  }: {
    userId: string;
    page?: number;
    pageSize?: number;
  }): Promise<InboxTransaction[]> {
    const offset = (page - 1) * pageSize;
    if (offset < 0) {
      throw new BadRequestException('Offset cannot be negative');
    }

    const transactions = await this.repository.find({
      relations: { account: true, category: true },
      where: {
        account: { user_id: userId },
        category: {
          id: IsNull(),
        },
      },
      order: {
        date: 'DESC',
      },
      take: pageSize,
      skip: offset,
    });

    return await this.withCategorySuggestions({ userId, transactions });
  }

  /**
   * Runs the user's active categorisation rules over inbox transactions and
   * attaches the first matching rule's category as a suggestion.
   *
   * Rules whose category the user no longer owns are skipped before
   * evaluation, so a lower rule with a valid category can still match. A
   * malformed stored rule is logged and skipped rather than failing the page.
   *
   * When no rule matches, the pending suggestion from the user's external
   * classification provider (if any) is attached instead. Rules always win so
   * the inbox never shows two competing suggestions.
   */
  private async withCategorySuggestions({
    userId,
    transactions,
  }: {
    userId: string;
    transactions: Transaction[];
  }): Promise<InboxTransaction[]> {
    const rules = await this.getUsableRules({
      userId,
      hasTransactions: transactions.length > 0,
    });
    const providerSuggestions = await this.getProviderSuggestions({
      userId,
      transactionIds: transactions.map((transaction) => transaction.id),
    });
    const brokenRuleIds = new Set<string>();

    return transactions.map((transaction) => {
      const match = rules.find((rule) => {
        if (brokenRuleIds.has(rule.id)) return false;
        try {
          return evaluateRule(transaction, rule);
        } catch (error) {
          brokenRuleIds.add(rule.id);
          this.logger.warn(
            `Skipping categorisation rule ${rule.id}: ${error instanceof Error ? error.message : String(error)}`,
          );
          return false;
        }
      });

      return {
        ...transaction,
        rule_id: match?.id,
        processed_category_id: match?.resultCategoryId,
        suggestion: match ? undefined : providerSuggestions.get(transaction.id),
      };
    });
  }

  /** Pending provider suggestions for the given transactions, by transaction. */
  private async getProviderSuggestions({
    userId,
    transactionIds,
  }: {
    userId: string;
    transactionIds: string[];
  }): Promise<Map<string, SuggestionDto>> {
    if (transactionIds.length === 0) return new Map();
    const suggestions = await this.repository.manager
      .getRepository(TransactionSuggestion)
      .findBy({
        user_id: userId,
        transaction_id: In(transactionIds),
        source: 'decision_api',
        status: 'pending',
      });
    return new Map(
      suggestions
        .filter((suggestion) => suggestion.suggested_category_id)
        .map((suggestion) => [
          suggestion.transaction_id,
          {
            id: suggestion.id,
            source: suggestion.source,
            categoryId: suggestion.suggested_category_id!,
            confidence: suggestion.confidence,
            ruleId: suggestion.rule_id,
          },
        ]),
    );
  }

  /** Active rules, in order, whose result category the user still owns. */
  private async getUsableRules({
    userId,
    hasTransactions,
  }: {
    userId: string;
    hasTransactions: boolean;
  }): Promise<DomainCategorizationRule[]> {
    if (!hasTransactions) return [];

    const rules = await this.rulesRepository.find({
      where: { userId, isActive: true },
      relations: { conditions: true },
      order: { order: 'ASC' },
    });
    if (rules.length === 0) return [];

    const categoryIds = [...new Set(rules.map((r) => r.resultCategoryId))];
    const ownedCategoryIds = new Set(
      (
        await this.categoryRepository.find({
          select: { id: true },
          where: { id: In(categoryIds), user_id: userId },
        })
      ).map((category) => category.id),
    );

    return rules
      .filter((rule) => ownedCategoryIds.has(rule.resultCategoryId))
      .map(toDomainRule);
  }

  async getUserTransactionsInboxCount({
    userId,
  }: {
    userId: string;
  }): Promise<number> {
    return await this.repository.count({
      where: {
        account: { user_id: userId },
        category: {
          id: IsNull(),
        },
      },
    });
  }

  /** Income and spending per currency for every transaction the filters match. */
  async getUserTransactionsTotals({
    userId,
    filters: { accounts, categories, startDate, endDate },
  }: {
    userId: string;
    filters: {
      accounts?: string[];
      categories?: string[];
      startDate?: Date;
      endDate?: Date;
    };
  }): Promise<TransactionTotals[]> {
    if (accounts?.length === 0) {
      throw new BadRequestException('Accounts cannot be empty');
    }

    const query = this.repository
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
      .where('account.user_id = :userId', { userId })
      .groupBy('transaction.currency')
      .orderBy('transaction.currency');

    // The same filters as getUserTransactions and getUserTransactionsCount.
    if (accounts) {
      query.andWhere('transaction.accountId IN (:...accounts)', { accounts });
    }
    if (categories) {
      query.andWhere('transaction.categoryId IN (:...categories)', {
        categories,
      });
    }
    if (startDate && endDate) {
      query.andWhere('transaction.date BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    }

    const rows = await query.getRawMany<{
      currency: string;
      income: string | number;
      spending: string | number;
    }>();
    return rows.map((row) => ({
      currency: row.currency,
      income: Number(row.income),
      spending: Number(row.spending),
    }));
  }

  async getUserTransactions({
    userId,
    page,
    pageSize,
    accounts,
    categories,
    startDate,
    endDate,
  }: {
    userId: string;
    page: number;
    pageSize: number;
    accounts?: string[];
    categories?: string[];
    startDate?: Date;
    endDate?: Date;
  }): Promise<Transaction[]> {
    this.logger.debug('Fetching user transactions with filters', {
      userId,
      page,
      pageSize,
      accounts,
      categories,
      startDate,
      endDate,
    });

    if (accounts?.length === 0) {
      throw new BadRequestException('Accounts cannot be empty');
    }

    const offset = (page - 1) * pageSize;
    if (offset < 0) {
      throw new BadRequestException('Offset cannot be negative');
    }

    return this.repository.find({
      relations: {
        account: true,
        category: true,
      },
      where: {
        account: { user_id: userId },
        ...(accounts && { accountId: In(accounts) }),
        ...(categories && { categoryId: In(categories) }),
        // ...(startDate && { date: MoreThanOrEqual(startDate) }),
        ...(startDate && endDate && { date: Between(startDate, endDate) }),
        // ...(endDate && { date: LessThanOrEqual(endDate) }),
        // date: MoreThanOrEqual(startDate), // LessThanOrEqual(endDate),
      },
      order: {
        date: 'DESC',
        // created_at: 'DESC',
      },
      take: pageSize,
      skip: offset,
    });
  }

  async create({
    userId,
    dto,
  }: {
    userId: string;
    dto: CreateTransactionDto;
  }): Promise<Transaction> {
    // Validate the user can access the account
    const account = await this.accountRepository.findOne({
      where: { id: dto.accountId, user_id: userId },
    });
    if (!account) {
      throw new NotFoundException();
    }

    await this.validateCategory(userId, dto.categoryId);
    const entity = this.repository.create({
      accountId: dto.accountId,
      description: dto.description,
      notes: dto.notes,
      amount: dto.amount,
      // Get the current currency of the account in case the user doesn't provide one
      currency: dto.currency ?? account.currency,
      date: new Date(dto.date),
      categoryId: dto.categoryId,
    });
    return this.repository.save(entity);
  }

  async findOne(id: string): Promise<Transaction> {
    const entity = await this.repository.findOne({
      relations: { account: true, category: true },
      where: {
        id: id,
      },
    });

    if (!entity) {
      throw new NotFoundException('Transaction not found');
    }
    return entity;
  }

  async updateUserTransaction({
    user_id,
    transaction_id,
    dto,
  }: {
    user_id: string;
    transaction_id: string;
    dto: UpdateTransactionDto;
  }): Promise<Transaction> {
    const dbEntity = await this.repository.findOne({
      where: {
        id: transaction_id,
        account: { user_id: user_id },
      },
    });

    if (!dbEntity) {
      throw new NotFoundException();
    }

    if (dto.accountId && dto.accountId !== dbEntity.accountId) {
      const account = await this.accountRepository.findOne({
        where: { id: dto.accountId, user_id },
      });
      if (!account) {
        throw new NotFoundException();
      }
    }

    await this.validateCategory(user_id, dto.categoryId);
    const updatedEntity = {
      ...dbEntity,
      accountId: dto.accountId ?? dbEntity.accountId,
      amount: dto.amount ?? dbEntity.amount,
      description: dto.description ?? dbEntity.description,
      notes: dto.notes === undefined ? dbEntity.notes : dto.notes,
      currency: dto.currency ?? dbEntity.currency,
      date: dto.date ? new Date(dto.date) : dbEntity.date,
      categoryId:
        dto.categoryId === undefined ? dbEntity.categoryId : dto.categoryId,
    };
    return await this.repository.save(updatedEntity);
  }

  async getAccountTransactions({
    accountId,
    startDate,
    endDate,
  }: {
    accountId: string;
    startDate: Date;
    endDate: Date;
  }): Promise<Transaction[]> {
    const transactions = await this.repository.find({
      where: {
        accountId: accountId,
        date: Between(startDate, endDate),
      },
      order: {
        date: 'DESC',
      },
    });

    return transactions;
  }

  async getAccountTransactionsSum({
    accountId,
    startDateExclusive,
    endDate,
  }: {
    accountId: string;
    startDateExclusive: Date;
    endDate: Date;
  }): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('transaction')
      .select('COALESCE(SUM(transaction.amount), 0)', 'sum')
      .where('transaction.accountId = :accountId', { accountId })
      .andWhere('transaction.date > :startDateExclusive', {
        startDateExclusive,
      })
      .andWhere('transaction.date <= :endDate', { endDate })
      .getRawOne<{ sum: string | number | null }>();

    return Number(result?.sum ?? 0);
  }

  async deleteUserTransaction({
    user_id,
    transaction_id,
  }: {
    user_id: string;
    transaction_id: string;
  }): Promise<Transaction> {
    const dbEntity = await this.repository.findOne({
      where: {
        id: transaction_id,
        account: { user_id: user_id },
      },
    });

    if (!dbEntity) {
      throw new NotFoundException();
    }

    return removeEntity(this.repository, dbEntity);
  }

  /**
   * Get all user transactions for export without pagination.
   * Used for CSV export functionality.
   */
  async getAllUserTransactionsForExport({
    userId,
    accounts,
    startDate,
    endDate,
  }: {
    userId: string;
    accounts?: string[];
    startDate?: Date;
    endDate?: Date;
  }): Promise<Transaction[]> {
    this.logger.debug('Fetching all user transactions for export', {
      userId,
      accounts,
      startDate,
      endDate,
    });

    return this.repository.find({
      relations: {
        account: true,
        category: true,
      },
      where: {
        account: { user_id: userId },
        ...(accounts && accounts.length > 0 && { accountId: In(accounts) }),
        ...(startDate && endDate
          ? { date: Between(startDate, endDate) }
          : startDate
            ? { date: MoreThanOrEqual(startDate) }
            : endDate
              ? { date: LessThanOrEqual(endDate) }
              : {}),
      },
      order: {
        date: 'DESC',
      },
    });
  }
}
