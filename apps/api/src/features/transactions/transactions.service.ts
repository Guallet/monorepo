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
import { Account } from '../accounts/entities/account.entity';
import { Category } from '../categories/entities/category.entity';
import { CategorizationRule } from '../rules/entities/categorization-rule.entity';
import { evaluateRules } from '../rules/engine';
import { toDomainRule } from '../rules/rule.mapper';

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

    return await this.withCategorySuggestions(userId, transactions);
  }

  /**
   * Runs the user's categorisation rules over inbox transactions and attaches
   * the first matching rule's category as a suggestion. Suggestions pointing
   * at categories the user no longer owns are dropped.
   */
  private async withCategorySuggestions(
    userId: string,
    transactions: Transaction[],
  ): Promise<InboxTransaction[]> {
    const rules =
      transactions.length === 0
        ? []
        : (
            await this.rulesRepository.find({
              where: { userId, isActive: true },
              relations: { conditions: true },
              order: { order: 'ASC' },
            })
          ).map(toDomainRule);

    const matches = transactions.map((transaction) =>
      evaluateRules(transaction, rules),
    );

    const suggestedCategoryIds = [
      ...new Set(
        matches
          .map((match) => match.categoryId)
          .filter((id): id is string => id != null),
      ),
    ];
    const ownedCategoryIds = new Set(
      suggestedCategoryIds.length === 0
        ? []
        : (
            await this.categoryRepository.find({
              select: { id: true },
              where: { id: In(suggestedCategoryIds), user_id: userId },
            })
          ).map((category) => category.id),
    );

    return transactions.map((transaction, index) => {
      const { categoryId, matchedRuleId } = matches[index];
      const isValid = categoryId != null && ownedCategoryIds.has(categoryId);
      return {
        ...transaction,
        rule_id: isValid ? (matchedRuleId ?? undefined) : undefined,
        processed_category_id: isValid ? categoryId : undefined,
      };
    });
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

    const updatedEntity = {
      ...dbEntity,
      accountId: dto.accountId ?? dbEntity.accountId,
      amount: dto.amount ?? dbEntity.amount,
      description: dto.description ?? dbEntity.description,
      notes: dto.notes ?? dbEntity.notes,
      currency: dto.currency ?? dbEntity.currency,
      date: dto.date ? new Date(dto.date) : dbEntity.date,
      categoryId: dto.categoryId ?? dbEntity.categoryId,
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

    return await this.repository.remove(dbEntity);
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
