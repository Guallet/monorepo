import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { Repository } from 'typeorm';
import { ConnectedAccount } from '../../entities/connected-account.entity';
import { ApiKeyProviderService } from '../api-key-provider.service';
import { SynciClient } from './synci.client';
import type { SynciRemoteAccount } from './types';

/** Days of overlap re-fetched on sync to pick up late-booked transactions. */
const SYNC_OVERLAP_DAYS = 7;

@Injectable()
export class SynciService extends ApiKeyProviderService<SynciRemoteAccount> {
  protected readonly provider = 'synci';
  protected readonly providerName = 'Synci';
  protected readonly logger = new Logger(SynciService.name);

  constructor(
    @InjectRepository(ConnectedAccount)
    remoteAccounts: Repository<ConnectedAccount>,
    @InjectRepository(Account)
    accounts: Repository<Account>,
    @InjectRepository(Transaction)
    transactions: Repository<Transaction>,
    private readonly client: SynciClient,
  ) {
    super(remoteAccounts, accounts, transactions);
  }

  protected fetchAccounts(apiKey: string) {
    return this.client.getAccounts(apiKey);
  }

  protected describeAccount(account: SynciRemoteAccount) {
    return {
      raw: account.raw,
      institutionName: account.institution_name ?? null,
      institutionLogo: account.institution_logo ?? null,
      provider: account.provider ?? null,
      currency: account.currency ?? null,
      status: account.status ?? 'ACTIVE',
      connectionStatus: account.connectionStatus,
      connectionExpiresAt: account.connectionExpiresAt,
      lastRefresh: account.lastRefresh,
    };
  }

  protected rawAccount(account: SynciRemoteAccount) {
    return account.raw;
  }

  protected fetchBalance(_apiKey: string, account: SynciRemoteAccount) {
    return Promise.resolve(this.client.getBalance(account));
  }

  protected fetchTransactions(
    apiKey: string,
    account: SynciRemoteAccount,
    lastSyncedAt?: Date | null,
  ) {
    const accountId = String(account.id);
    // On import, fetch the full history.
    if (lastSyncedAt === undefined) {
      return this.client.getTransactions(apiKey, accountId);
    }
    const to = new Date().toISOString().slice(0, 10);
    const from = lastSyncedAt ? new Date(lastSyncedAt) : null;
    from?.setUTCDate(from.getUTCDate() - SYNC_OVERLAP_DAYS);
    return this.client.getTransactions(
      apiKey,
      accountId,
      from?.toISOString().slice(0, 10),
      to,
    );
  }
}
