import { type AmountFormat, Currency } from 'src/utils/Money';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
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
import { ImportMappingError } from '../errors/import-mapping.error';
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

    const accountIdMap = await this.createAccounts(
      userId,
      accountMappings,
      defaultCurrency,
    );

    const categoryIdMap = await this.createCategories(
      userId,
      categoryMappings ?? {},
    );

    const validationResult = await this.validateAndPrepareTransactions(
      csvData,
      fieldMappings,
      accountIdMap,
      categoryIdMap,
      defaultCurrency,
      dto.amountFormat,
    );

    let failedCount = validationResult.failedCount;
    const { preparedTransactions } = validationResult;

    preparedTransactions.sort((a, b) => b.date.getTime() - a.date.getTime());

    const insertResult = await this.insertTransactionsInBatches(
      preparedTransactions,
      onProgress,
    );

    let processedCount = insertResult.processedCount;
    if (insertResult.errorMessage) {
      failedCount = preparedTransactions.length + failedCount;
      processedCount = 0;
    }

    return { processed: processedCount, failed: failedCount };
  }

  // ── private helpers (extracted from CsvImportProcessor) ──────────────

  private async validateAndPrepareTransactions(
    csvData: CsvRowData[],
    fieldMappings: FieldMappings,
    accountIdMap: Map<string, string>,
    categoryIdMap: Map<string, string>,
    defaultCurrency: string,
    amountFormat: AmountFormat | undefined,
  ): Promise<{
    preparedTransactions: PreparedTransaction[];
    failedCount: number;
  }> {
    const accountIds = [...new Set(accountIdMap.values())];
    const accounts = await Promise.all(
      accountIds.map((id) => this.accountsService.findOneById(id)),
    );
    const currencies = new Map(
      accountIds.map(
        (id, index) =>
          [
            id,
            Currency.fromISOCode(accounts[index]?.currency || defaultCurrency),
          ] as const,
      ),
    );
    const rejected = new RejectedRows();
    const results = csvData.map((row) =>
      this.processRow(
        row,
        fieldMappings,
        accountIdMap,
        categoryIdMap,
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
    accountIdMap: Map<string, string>,
    categoryIdMap: Map<string, string>,
    currencies: Map<string, Currency>,
    amountFormat: AmountFormat | undefined,
    rejected: RejectedRows,
  ): PreparedTransaction | null {
    const accountKey = (row[fieldMappings.account] as string) || 'default';
    const categoryKey = row[fieldMappings.category] as string | undefined;

    const accountId = accountIdMap.get(accountKey);
    const categoryId = categoryKey ? categoryIdMap.get(categoryKey) : undefined;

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
    preparedTransactions: PreparedTransaction[],
    onProgress?: (percent: number) => Promise<void>,
  ): Promise<{ processedCount: number; errorMessage: string | null }> {
    if (preparedTransactions.length === 0) {
      return { processedCount: 0, errorMessage: null };
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let processedCount = 0;
    let errorMessage: string | null = null;

    try {
      const transactionRepository =
        queryRunner.manager.getRepository(Transaction);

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

        await transactionRepository.save(entities);
        processedCount += entities.length;

        if (onProgress) {
          const progress = Math.round(
            ((start + batch.length) / preparedTransactions.length) * 100,
          );
          await onProgress(progress);
        }
      }

      await queryRunner.commitTransaction();
    } catch (insertError) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        'Error inserting transactions, rolling back',
        insertError,
      );
      errorMessage =
        insertError instanceof Error
          ? insertError.message
          : String(insertError);
      processedCount = 0;
    } finally {
      await queryRunner.release();
    }

    return { processedCount, errorMessage };
  }

  private async createAccounts(
    userId: string,
    accountMappings: Record<string, AccountMapping>,
    defaultCurrency: string,
  ): Promise<Map<string, string>> {
    const accountIdMap = new Map<string, string>();

    for (const [key, mapping] of Object.entries(accountMappings)) {
      if (mapping.id) {
        await this.accountsService.getUserAccount(userId, mapping.id);
        accountIdMap.set(key, mapping.id);
        continue;
      }
      if (!mapping.shouldCreate) {
        throw new ImportMappingError(
          'An account mapping is missing an ID and shouldCreate is false',
          `Account mapping for key "${key}" is missing an ID and shouldCreate is false`,
        );
      }
      try {
        const account = await this.accountsService.create({
          user_id: userId,
          dto: {
            name: mapping.name,
            currency: defaultCurrency,
            type: AccountType.CURRENT_ACCOUNT,
            source: AccountSource.IMPORTED,
            source_name: 'CSV Import',
          },
        });
        accountIdMap.set(key, account.id);
      } catch (error) {
        this.logger.error(`Error creating account ${mapping.name}`, error);
        throw error;
      }
    }

    return accountIdMap;
  }

  private async createCategories(
    userId: string,
    categoryMappings: Record<string, CategoryMapping>,
  ): Promise<Map<string, string>> {
    const categoryIdMap = new Map<string, string>();

    for (const [key, mapping] of Object.entries(categoryMappings)) {
      if (mapping.id) {
        const category = await this.categoriesService.findUserCategory({
          user_id: userId,
          id: mapping.id,
        });
        if (!category) {
          throw new ImportMappingError(
            'A mapped category is not available',
            `Category mapping for "${key}" is not available`,
          );
        }
        categoryIdMap.set(key, mapping.id);
        continue;
      }
      if (!mapping.shouldCreate) continue;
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
        categoryIdMap.set(key, category.id);
      } catch (error) {
        // Fail before any row is saved, as for accounts: silently dropping
        // the mapping would import the rows as uncategorised.
        this.logger.error(`Error creating category ${mapping.name}`, error);
        const reason = error instanceof Error ? error.message : String(error);
        throw new ImportMappingError(
          `A mapped category could not be created: ${reason}`,
          `Category mapping for "${key}" could not be created: ${reason}`,
        );
      }
    }

    return categoryIdMap;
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
