import { type AmountFormat, Currency } from 'src/utils/Money';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { AccountsService } from '../../accounts/accounts.service';
import { UsersService } from '../../users/users.service';
import { DataImportRequestDto } from '../dto/data-import-request.dto';
import { DEFAULT_CURRENCY } from '../constants/import-defaults';
import { AccountType } from 'src/features/accounts/entities/accountType.model';
import { AccountSource } from 'src/features/accounts/entities/accountSource.model';
import { parseImportAmount } from '../utils/import-amount';
import {
  type JsonNumber,
  parseJsonKeepingAmounts,
} from '../utils/json-amounts';
import { RejectedRows } from '../utils/rejected-rows';
import { ImportEngine, ImportEngineResult } from './import-engine.interface';

interface JsonTransaction {
  date: string;
  amount: JsonNumber | string;
  description?: string;
  notes?: string;
  account?: string;
  currency?: string;
  category?: string;
}

@Injectable()
export class JsonImportEngine implements ImportEngine {
  readonly formatLabel = 'JSON';

  private readonly logger = new Logger(JsonImportEngine.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly accountsService: AccountsService,
    private readonly usersService: UsersService,
  ) {}

  async execute(
    userId: string,
    dto: DataImportRequestDto,
  ): Promise<ImportEngineResult> {
    const { jsonContent } = dto;

    if (!jsonContent) {
      throw new Error('JSON import requires jsonContent');
    }

    let parsed: JsonTransaction[];
    try {
      parsed = parseJsonKeepingAmounts(jsonContent) as JsonTransaction[];
    } catch {
      throw new Error('Invalid JSON content: could not parse');
    }

    if (!Array.isArray(parsed)) {
      throw new TypeError(
        'Invalid JSON content: expected an array of transactions',
      );
    }

    // All or nothing: a failure leaves no new account behind.
    return this.dataSource.transaction((manager) =>
      this.importTransactions(manager, userId, parsed, dto.amountFormat),
    );
  }

  private async importTransactions(
    manager: EntityManager,
    userId: string,
    transactions: JsonTransaction[],
    amountFormat: AmountFormat | undefined,
  ): Promise<ImportEngineResult> {
    const defaultCurrency = await this.getUserDefaultCurrency(userId);
    const account = await this.resolveDefaultAccount(
      manager,
      userId,
      defaultCurrency,
    );

    const rejected = new RejectedRows();
    const validEntities: Partial<Transaction>[] = [];

    for (const tx of transactions) {
      const date = new Date(tx.date);
      if (Number.isNaN(date.getTime())) {
        rejected.add('invalid_date');
        continue;
      }

      let amount: number;
      let currency: Currency;
      try {
        currency = Currency.fromISOCode(
          String(tx.currency || account.currency),
        );
        amount = parseImportAmount(tx.amount, currency, amountFormat);
      } catch (error) {
        rejected.addAmountError(error);
        continue;
      }

      validEntities.push({
        accountId: account.id,
        description: tx.description || 'Imported transaction',
        notes: tx.notes || '',
        amount,
        currency: currency.code,
        date,
        categoryId: null,
      });
    }

    if (rejected.total > 0) {
      this.logger.warn(rejected.toString());
    }

    if (validEntities.length > 0) {
      const repository = manager.getRepository(Transaction);
      await repository.save(validEntities);
    }

    return { processed: validEntities.length, failed: rejected.total };
  }

  private async resolveDefaultAccount(
    manager: EntityManager,
    userId: string,
    defaultCurrency: string,
  ): Promise<{ id: string; currency: string }> {
    const accountName = 'JSON Imported Account';
    const accounts = await this.accountsService.findAllUserAccounts(userId);
    const existing = accounts.find((a) => a.name === accountName);

    if (existing) {
      return {
        id: existing.id,
        currency: existing.currency || defaultCurrency,
      };
    }

    const account = await this.accountsService.create({
      manager,
      user_id: userId,
      dto: {
        name: accountName,
        currency: defaultCurrency,
        type: AccountType.CURRENT_ACCOUNT,
        source: AccountSource.IMPORTED,
        source_name: 'JSON Import - API',
      },
    });

    return { id: account.id, currency: defaultCurrency };
  }

  private async getUserDefaultCurrency(userId: string): Promise<string> {
    const user = await this.usersService.findUserData(userId);
    return user?.default_currency || DEFAULT_CURRENCY;
  }
}
