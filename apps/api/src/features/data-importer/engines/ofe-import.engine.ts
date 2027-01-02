import { Currency } from 'src/utils/Money';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AccountsService } from '../../accounts/accounts.service';
import { UsersService } from '../../users/users.service';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { DataImportRequestDto } from '../dto/data-import-request.dto';
import { DEFAULT_CURRENCY } from '../constants/import-defaults';
import { AccountType } from 'src/features/accounts/entities/accountType.model';
import { AccountSource } from 'src/features/accounts/entities/accountSource.model';
import { parseOfxAmount } from '../utils/import-amount';
import { RejectedRows } from '../utils/rejected-rows';
import { ImportEngine, ImportEngineResult } from './import-engine.interface';

interface ParsedOfeTransaction {
  date: Date;
  amount: number;
  description: string;
  notes: string;
}

@Injectable()
export class OfeImportEngine implements ImportEngine {
  readonly formatLabel = 'OFE';

  private readonly logger = new Logger(OfeImportEngine.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly accountsService: AccountsService,
    private readonly usersService: UsersService,
  ) {}

  async execute(
    userId: string,
    dto: DataImportRequestDto,
  ): Promise<ImportEngineResult> {
    const { ofeContent } = dto;

    if (!ofeContent) {
      throw new Error('OFE import requires ofeContent');
    }

    // All or nothing: a failure leaves no new account behind.
    return this.dataSource.transaction((manager) =>
      this.importTransactions(manager, userId, ofeContent),
    );
  }

  private async importTransactions(
    manager: EntityManager,
    userId: string,
    ofeContent: string,
  ): Promise<ImportEngineResult> {
    const account = await this.resolveAccount(manager, userId, ofeContent);
    const currency = Currency.fromISOCode(account.currency);
    const rejected = new RejectedRows();
    const validTransactions = this.parseOfeTransactions(
      ofeContent,
      currency,
      rejected,
    );

    if (rejected.total > 0) {
      this.logger.warn(rejected.toString());
    }

    if (validTransactions.length > 0) {
      const repository = manager.getRepository(Transaction);
      await repository.save(
        validTransactions.map((tx) => ({
          accountId: account.id,
          description: tx.description,
          notes: tx.notes,
          amount: tx.amount,
          currency: currency.code,
          date: tx.date,
          categoryId: null,
        })),
      );
    }

    return { processed: validTransactions.length, failed: rejected.total };
  }

  // ── OFE parsing (extracted from OfeImportProcessor) ──────────────────

  private parseOfeTransactions(
    ofeContent: string,
    currency: Currency,
    rejected: RejectedRows,
  ): ParsedOfeTransaction[] {
    const statementRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
    const matches = ofeContent.matchAll(statementRegex);

    const transactions: ParsedOfeTransaction[] = [];
    for (const match of matches) {
      const block = match[1];
      const dateRaw = this.extractTag(block, 'DTPOSTED');
      const amountRaw = this.extractTag(block, 'TRNAMT');
      const name = this.extractTag(block, 'NAME');
      const memo = this.extractTag(block, 'MEMO');
      const trnType = this.extractTag(block, 'TRNTYPE');

      const description = name || memo || trnType || 'Imported transaction';
      const notes = memo || '';
      const date = this.parseOfeDate(dateRaw);
      if (Number.isNaN(date.getTime())) {
        rejected.add('invalid_date');
        continue;
      }

      let amount: number;
      try {
        amount = parseOfxAmount(amountRaw, currency);
      } catch (error) {
        rejected.addAmountError(error);
        continue;
      }

      transactions.push({ date, amount, description, notes });
    }

    return transactions;
  }

  private parseOfeDate(rawDate: string | null): Date {
    if (!rawDate) {
      return new Date(Number.NaN);
    }
    const normalized = rawDate.substring(0, 8);
    const year = normalized.substring(0, 4);
    const month = normalized.substring(4, 6);
    const day = normalized.substring(6, 8);
    return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
  }

  private extractTag(content: string, tag: string): string | null {
    const regex = new RegExp(String.raw`<${tag}>([^<\r\n]+)`, 'i');
    const match = new RegExp(regex).exec(content);
    return match?.[1]?.trim() ?? null;
  }

  /** The account of the file and its currency, created if it doesn't exist. */
  private async resolveAccount(
    manager: EntityManager,
    userId: string,
    ofeContent: string,
  ): Promise<{ id: string; currency: string }> {
    const accountKey =
      this.extractTag(ofeContent, 'ACCTID') ??
      this.extractTag(ofeContent, 'BANKID') ??
      'OFE Imported Account';
    const accountName = `OFE ${accountKey}`;
    const accounts = await this.accountsService.findAllUserAccounts(userId);
    const existingAccount = accounts.find(
      (account) => account.name === accountName,
    );

    if (existingAccount) {
      return {
        id: existingAccount.id,
        currency:
          existingAccount.currency ||
          (await this.getUserDefaultCurrency(userId)),
      };
    }

    const currency = await this.getUserDefaultCurrency(userId);

    const account = await this.accountsService.create({
      manager,
      user_id: userId,
      dto: {
        name: accountName,
        currency,
        type: AccountType.CURRENT_ACCOUNT,
        source: AccountSource.IMPORTED,
        source_name: 'OFE Import - API',
      },
    });

    return { id: account.id, currency };
  }

  private async getUserDefaultCurrency(userId: string): Promise<string> {
    const user = await this.usersService.findUserData(userId);
    return user?.default_currency || DEFAULT_CURRENCY;
  }
}
