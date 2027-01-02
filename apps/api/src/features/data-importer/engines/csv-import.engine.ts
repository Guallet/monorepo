import { getAccountKey } from '../utils/csv-account';
import { type AmountFormat, Currency } from 'src/utils/Money';
import { HttpException, Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Account } from '../../accounts/entities/account.entity';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { AccountsService } from '../../accounts/accounts.service';
import { CategoriesService } from '../../categories/categories.service';
import { UsersService } from '../../users/users.service';
import type {
  AccountMapping,
  CategoryMapping,
  CsvRowData,
  FieldMappings,
} from '../dto/csv-import-request.dto';
import { DataImportRequestDto } from '../dto/data-import-request.dto';
import {
  DEFAULT_CURRENCY,
  DEFAULT_CATEGORY_ICON,
  DEFAULT_CATEGORY_COLOR,
} from '../constants/import-defaults';
import { parseImportAmount } from '../utils/import-amount';
import { parseDate } from '../utils/date.utils';
import { RejectedRows } from '../utils/rejected-rows';
import { AccountSource } from 'src/features/accounts/entities/accountSource.model';
import { AccountType } from 'src/features/accounts/entities/accountType.model';
import { ImportEngine, ImportEngineResult } from './import-engine.interface';

const BATCH_SIZE = 150;

interface PreparedTransaction {
  accountId: string;
  description: string;
  notes: string | undefined;
  amount: number;
  currency: string;
  date: Date;
  categoryId: string | null;
}

@Injectable()
export class CsvImportEngine implements ImportEngine {
  readonly formatLabel = 'CSV';

  private readonly logger = new Logger(CsvImportEngine.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly accountsService: AccountsService,
    private readonly categoriesService: CategoriesService,
    private readonly usersService: UsersService,
  ) {}

  async execute(
    userId: string,
    dto: DataImportRequestDto,
    onProgress?: (percent: number) => Promise<void>,
  ): Promise<ImportEngineResult> {
    const { csvData, fieldMappings, accountMappings, categoryMappings } = dto;

    if (!csvData || !fieldMappings || !accountMappings) {
      throw new Error(
        'CSV import requires csvData, fieldMappings, and accountMappings',
      );
    }

    const defaultCurrency = await this.getUserDefaultCurrency(userId);

    const accounts = await this.findAccounts(userId, accountMappings);
    const categoryIds = await this.findCategories(
      userId,
      categoryMappings ?? {},
    );

    const newCategoryIds: string[] = [];
    try {
      // Not in the transaction below: until it ends, which can take minutes,
      // new categories would block the user's other changes.
      await this.createCategories(
        userId,
        categoryMappings ?? {},
        categoryIds,
        newCategoryIds,
      );

      return await this.dataSource.transaction(async (manager) => {
        await this.createAccounts(
          manager,
          userId,
          accountMappings,
          defaultCurrency,
          accounts,
        );

        const { preparedTransactions, failedCount } = this.prepareTransactions(
          csvData,
          fieldMappings,
          accounts,
          categoryIds,
          defaultCurrency,
          dto.amountFormat,
        );
        preparedTransactions.sort(
          (a, b) => b.date.getTime() - a.date.getTime(),
        );
        await this.insertTransactionsInBatches(
          manager,
          preparedTransactions,
          onProgress,
        );

        return { processed: preparedTransactions.length, failed: failedCount };
      });
    } catch (error) {
      await this.removeCategories(userId, newCategoryIds);
      throw error;
    }
  }

  // ── private helpers (extracted from CsvImportProcessor) ──────────────

  private prepareTransactions(
    csvData: CsvRowData[],
    fieldMappings: FieldMappings,
    accounts: Map<string, Account>,
    categoryIds: Map<string, string>,
    defaultCurrency: string,
    amountFormat: AmountFormat | undefined,
  ): {
    preparedTransactions: PreparedTransaction[];
    failedCount: number;
  } {
    const currencies = new Map(
      [...accounts.values()].map(
        ({ id, currency }) =>
          [id, Currency.fromISOCode(currency || defaultCurrency)] as const,
      ),
    );
    const rejected = new RejectedRows();
    const results = csvData.map((row) =>
      this.processRow(
        row,
        fieldMappings,
        accounts,
        categoryIds,
        currencies,
        amountFormat,
        rejected,
      ),
    );
    if (rejected.total > 0) {
      this.logger.warn(rejected.toString());
    }
    return {
      preparedTransactions: results.filter(
        (result): result is PreparedTransaction => result !== null,
      ),
      failedCount: rejected.total,
    };
  }

  private processRow(
    row: CsvRowData,
    fieldMappings: FieldMappings,
    accounts: Map<string, Account>,
    categoryIds: Map<string, string>,
    currencies: Map<string, Currency>,
    amountFormat: AmountFormat | undefined,
    rejected: RejectedRows,
  ): PreparedTransaction | null {
    const accountKey = getAccountKey(row, fieldMappings.account);
    const categoryKey = row[fieldMappings.category] as string | undefined;

    const accountId = accounts.get(accountKey)?.id;
    const categoryId = categoryKey ? categoryIds.get(categoryKey) : undefined;

    if (!accountId) {
      rejected.add('unmapped_account');
      return null;
    }

    const dateValue = row[fieldMappings.date] as string;
    const parsedDate = parseDate(dateValue);
    if (!parsedDate) {
      rejected.add('invalid_date');
      return null;
    }

    const currency = currencies.get(accountId)!;
    let amount: number;
    try {
      amount = parseImportAmount(
        row[fieldMappings.amount],
        currency,
        amountFormat,
      );
    } catch (error) {
      rejected.addAmountError(error);
      return null;
    }

    return {
      accountId,
      description: (row[fieldMappings.description] as string) || '',
      notes: (row[fieldMappings.notes] as string) || undefined,
      amount,
      currency: currency.code,
      date: parsedDate,
      categoryId: categoryId || null,
    };
  }

  private async insertTransactionsInBatches(
    manager: EntityManager,
    preparedTransactions: PreparedTransaction[],
    onProgress?: (percent: number) => Promise<void>,
  ): Promise<void> {
    const repository = manager.getRepository(Transaction);

    for (
      let start = 0;
      start < preparedTransactions.length;
      start += BATCH_SIZE
    ) {
      const batch = preparedTransactions.slice(start, start + BATCH_SIZE);
      const entities = batch.map((txData) => {
        const entity = new Transaction();
        entity.accountId = txData.accountId;
        entity.description = txData.description;
        entity.notes = txData.notes ?? '';
        entity.amount = txData.amount;
        entity.currency = txData.currency;
        entity.date = txData.date;
        entity.categoryId = txData.categoryId;
        return entity;
      });
      await repository.save(entities);

      if (onProgress) {
        const progress = Math.round(
          ((start + batch.length) / preparedTransactions.length) * 100,
        );
        await onProgress(progress);
      }
    }
  }

  /** The accounts that the user chose for the accounts of the file. */
  private async findAccounts(
    userId: string,
    accountMappings: Record<string, AccountMapping>,
  ): Promise<Map<string, Account>> {
    const accounts = new Map<string, Account>();

    for (const [key, mapping] of Object.entries(accountMappings)) {
      if (mapping.id) {
        accounts.set(
          key,
          await this.accountsService.getUserAccount(userId, mapping.id),
        );
      } else if (!mapping.shouldCreate) {
        throw new Error(
          `Account mapping for key "${key}" is missing an ID and shouldCreate is false`,
        );
      }
    }

    return accounts;
  }

  /** Adds the accounts that don't exist yet to `accounts`. */
  private async createAccounts(
    manager: EntityManager,
    userId: string,
    accountMappings: Record<string, AccountMapping>,
    defaultCurrency: string,
    accounts: Map<string, Account>,
  ): Promise<void> {
    for (const [key, mapping] of Object.entries(accountMappings)) {
      if (mapping.id) continue;
      const account = await this.accountsService.create({
        manager,
        user_id: userId,
        dto: {
          name: mapping.name,
          currency: defaultCurrency,
          type: AccountType.CURRENT_ACCOUNT,
          source: AccountSource.IMPORTED,
          source_name: 'CSV Import',
        },
      });
      accounts.set(key, account);
    }
  }

  /** The categories that the user chose for the categories of the file. */
  private async findCategories(
    userId: string,
    categoryMappings: Record<string, CategoryMapping>,
  ): Promise<Map<string, string>> {
    const categoryIds = new Map<string, string>();

    for (const [key, mapping] of Object.entries(categoryMappings)) {
      if (!mapping.id) continue;
      const category = await this.categoriesService.findUserCategory({
        user_id: userId,
        id: mapping.id,
      });
      if (!category) {
        throw new Error(`Category mapping for "${key}" is not available`);
      }
      categoryIds.set(key, mapping.id);
    }

    return categoryIds;
  }

  /** Adds the categories that don't exist yet to `categoryIds`. */
  private async createCategories(
    userId: string,
    categoryMappings: Record<string, CategoryMapping>,
    categoryIds: Map<string, string>,
    newCategoryIds: string[],
  ): Promise<void> {
    for (const [key, mapping] of Object.entries(categoryMappings)) {
      if (mapping.id || !mapping.shouldCreate) continue;
      try {
        const category = await this.categoriesService.create({
          user_id: userId,
          dto: {
            name: mapping.name,
            icon: DEFAULT_CATEGORY_ICON,
            colour: DEFAULT_CATEGORY_COLOR,
            parentId: null,
          },
        });
        categoryIds.set(key, category.id);
        newCategoryIds.push(category.id);
      } catch (error) {
        // A refused name, for example, and not a failure of the database.
        if (!(error instanceof HttpException)) throw error;
        throw new Error(
          `Category mapping for "${key}" could not be created: ${error.message}`,
        );
      }
    }
  }

  /** Removes what a failed import created, unless it is in use by now. */
  private async removeCategories(
    userId: string,
    categoryIds: string[],
  ): Promise<void> {
    for (const category_id of categoryIds) {
      try {
        await this.categoriesService.removeUserCategory({
          user_id: userId,
          category_id,
          keepIfAssigned: true,
        });
      } catch (error) {
        this.logger.warn(
          `Could not remove category ${category_id} of a failed import`,
          error,
        );
      }
    }
  }

  private async getUserDefaultCurrency(userId: string): Promise<string> {
    try {
      const user = await this.usersService.findUserData(userId);
      if (user?.default_currency) {
        return user.default_currency;
      }
    } catch (error) {
      this.logger.error(
        `Could not resolve user default currency for ${userId}, using fallback`,
        error,
      );
    }
    return DEFAULT_CURRENCY;
  }
}
