import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { Repository } from 'typeorm';
import { ConnectedAccount } from '../../entities/connected-account.entity';
import { connectionStatusFromProvider } from '../../models/bank-connection-state.model';
import { ApiKeyProviderService } from '../api-key-provider.service';
import { LunchFlowClient } from './lunchflow.client';
import type { LunchFlowRemoteAccount } from './types';

@Injectable()
export class LunchFlowService extends ApiKeyProviderService<LunchFlowRemoteAccount> {
  protected readonly provider = 'lunchflow';
  protected readonly providerName = 'Lunch Flow';
  protected readonly logger = new Logger(LunchFlowService.name);

  constructor(
    @InjectRepository(ConnectedAccount)
    remoteAccounts: Repository<ConnectedAccount>,
    @InjectRepository(Account)
    accounts: Repository<Account>,
    @InjectRepository(Transaction)
    transactions: Repository<Transaction>,
    private readonly client: LunchFlowClient,
  ) {
    super(remoteAccounts, accounts, transactions);
  }

  protected fetchAccounts(apiKey: string) {
    return this.client.getAccounts(apiKey);
  }

  protected describeAccount(account: LunchFlowRemoteAccount) {
    return {
      raw: account,
      institutionName: account.institution_name ?? null,
      institutionLogo: account.institution_logo ?? null,
      currency: account.currency ?? null,
      status: account.status ?? 'ACTIVE',
      connectionStatus: connectionStatusFromProvider(account.status),
    };
  }

  protected rawAccount(account: LunchFlowRemoteAccount) {
    return account;
  }

  protected fetchBalance(apiKey: string, account: LunchFlowRemoteAccount) {
    return this.client.getBalance(apiKey, String(account.id));
  }

  protected fetchTransactions(apiKey: string, account: LunchFlowRemoteAccount) {
    return this.client.getTransactions(apiKey, String(account.id));
  }
}
