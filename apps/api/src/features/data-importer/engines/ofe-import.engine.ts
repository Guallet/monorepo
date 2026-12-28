import { Currency } from 'src/utils/Money';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountsService } from '../../accounts/accounts.service';
import { UsersService } from '../../users/users.service';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { DataImportRequestDto } from '../dto/data-import-request.dto';
import { DEFAULT_CURRENCY } from '../constants/import-defaults';
import { AccountType } from 'src/features/accounts/entities/accountType.model';
import { AccountSource } from 'src/features/accounts/entities/accountSource.model';
import { parseOfxAmount } from '../utils/import-amount';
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

    const currency = Currency.fromISOCode(
      await this.getUserDefaultCurrency(userId),
    );
    const accountId = await this.resolveAccountId(userId, ofeContent);
    const parsedTransactions = this.parseOfeTransactions(ofeContent, currency);

    let failedCount = 0;
    const validTransactions = parsedTransactions.filter((tx) => {
      if (Number.isNaN(tx.amount) || Number.isNaN(tx.date.getTime())) {
        failedCount++;
        return false;
      }
      return true;
    });

    if (validTransactions.length > 0) {
      const repository = this.dataSource.getRepository(Transaction);
      await repository.save(
        validTransactions.map((tx) => ({
          accountId,
          description: tx.description,
          notes: tx.notes,
          amount: tx.amount,
          currency: currency.code,
          date: tx.date,
          categoryId: null,
        })),
      );
    }

    return { processed: validTransactions.length, failed: failedCount };
  }

  // ── OFE parsing (extracted from OfeImportProcessor) ──────────────────

  private parseOfeTransactions(
    ofeContent: string,
    currency: Currency,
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
      const amount = this.parseOfeAmount(amountRaw, currency);
      const date = this.parseOfeDate(dateRaw);

      transactions.push({ date, amount, description, notes });
    }

    return transactions;
  }

  private parseOfeAmount(rawAmount: string | null, currency: Currency): number {
    try {
      return parseOfxAmount(rawAmount, currency);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : error);
      return Number.NaN;
    }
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

  private async resolveAccountId(
    userId: string,
    ofeContent: string,
  ): Promise<string> {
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
      return existingAccount.id;
    }

    const account = await this.accountsService.create({
      user_id: userId,
      dto: {
        name: accountName,
        currency: await this.getUserDefaultCurrency(userId),
        type: AccountType.CURRENT_ACCOUNT,
        source: AccountSource.IMPORTED,
        source_name: 'OFE Import - API',
      },
    });

    return account.id;
  }

  private async getUserDefaultCurrency(userId: string): Promise<string> {
    const user = await this.usersService.findUserData(userId);
    return user?.default_currency || DEFAULT_CURRENCY;
  }
}
