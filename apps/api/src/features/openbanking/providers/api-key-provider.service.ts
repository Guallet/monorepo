import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { Account } from 'src/features/accounts/entities/account.entity';
import { AccountSource } from 'src/features/accounts/entities/accountSource.model';
import { AccountType } from 'src/features/accounts/entities/accountType.model';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import {
  PersonalProviderTransaction,
  persistPersonalProviderTransactions,
} from 'src/features/transactions/personal-provider-transactions';
import { Repository } from 'typeorm';
import { ConnectedAccount } from '../entities/connected-account.entity';
import {
  ProviderAccount,
  BankProviderAdapter,
  ProviderContext,
  ProviderIdentity,
  requireApiKey,
} from './bank-provider.interface';
import { retainUnavailableAccounts } from './retain-unavailable-accounts';
import { updateSyncedAccount } from './update-synced-account';

export type ApiKeyProviderAccount = {
  id: string | number;
  connection_id?: string | number | null;
  name: string;
  currency?: string | null;
};

export type ProviderBalance = { amount: number; currency: string };

/**
 * Shared import and sync flow for providers that authenticate with a single
 * API key and expose accounts, balances and transactions (Lunch Flow, Synci).
 * Subclasses only describe how to talk to their provider.
 */
export abstract class ApiKeyProviderService<
  TAccount extends ApiKeyProviderAccount,
> implements BankProviderAdapter {
  protected abstract readonly provider: 'lunchflow' | 'synci';
  /** Shown as the account source and in error messages. */
  protected abstract readonly providerName: string;
  protected abstract readonly logger: Logger;

  protected constructor(
    protected readonly remoteAccounts: Repository<ConnectedAccount>,
    protected readonly accounts: Repository<Account>,
    protected readonly transactions: Repository<Transaction>,
  ) {}

  protected abstract fetchAccounts(apiKey: string): Promise<TAccount[]>;

  /** Provider-specific fields of a discovered account. */
  protected abstract describeAccount(
    account: TAccount,
  ): Omit<ProviderAccount, 'id' | 'name' | 'linkedAccountId'>;

  /** The original provider payload stored on the account link. */
  protected abstract rawAccount(account: TAccount): Record<string, unknown>;

  protected abstract fetchBalance(
    apiKey: string,
    account: TAccount,
  ): Promise<ProviderBalance>;

  /**
   * Transactions for an account. `lastSyncedAt` is undefined on import,
   * so providers that support date ranges can fetch the full history.
   */
  protected abstract fetchTransactions(
    apiKey: string,
    account: TAccount,
    lastSyncedAt?: Date | null,
  ): Promise<PersonalProviderTransaction[]>;

  async validateCredentials({ credentials }: ProviderContext): Promise<void> {
    await this.fetchAccounts(requireApiKey(credentials));
  }

  async disconnect({ userId }: ProviderIdentity): Promise<void> {
    await this.remoteAccounts.update(
      { provider: this.provider, user_id: userId },
      { is_linked: false },
    );
  }

  async listAccounts({ userId, credentials }: ProviderContext) {
    const apiKey = requireApiKey(credentials);
    const [accounts, linked] = await Promise.all([
      this.fetchAccounts(apiKey),
      this.remoteAccounts.find({
        where: { provider: this.provider, user_id: userId },
      }),
    ]);
    const linkedByRemoteId = new Map(
      linked
        .filter((item) => item.is_linked)
        .map((item) => [item.remote_account_id, item.guallet_account_id]),
    );
    const discovered = accounts.map((account) => ({
      ...this.describeAccount(account),
      id: String(account.id),
      name: account.name,
      linkedAccountId: linkedByRemoteId.get(String(account.id)) ?? null,
    }));
    return retainUnavailableAccounts(userId, discovered, linked, this.accounts);
  }

  async importAccounts({
    userId,
    credentials,
    accountIds,
  }: ProviderContext & { accountIds: string[] }): Promise<string[]> {
    const apiKey = requireApiKey(credentials);
    const remote = await this.fetchAccounts(apiKey);
    const requested = new Set(accountIds);
    const selected = remote.filter((account) =>
      requested.has(String(account.id)),
    );
    if (selected.length !== requested.size) {
      throw new BadRequestException(
        `One or more ${this.providerName} accounts are unavailable`,
      );
    }

    // Finish every write before releasing the connection lock, even on failure.
    const imported: string[] = [];
    for (const account of selected) {
      const mapping = await this.importRemoteAccount(userId, apiKey, account);
      imported.push(mapping.guallet_account_id);
    }
    return imported;
  }

  async sync({ userId, credentials }: ProviderContext) {
    const apiKey = requireApiKey(credentials);
    const mappings = await this.remoteAccounts.find({
      where: { provider: this.provider, user_id: userId, is_linked: true },
    });
    const remote = await this.fetchAccounts(apiKey);
    const remoteById = new Map(
      remote.map((account) => [String(account.id), account]),
    );
    const results = await Promise.all(
      mappings.map(async (mapping) => {
        const account = remoteById.get(mapping.remote_account_id);
        if (!account) return mapping.remote_account_id;
        try {
          const localAccount = await this.accounts.findOne({
            where: { id: mapping.guallet_account_id, user_id: userId },
          });
          if (!localAccount) return mapping.remote_account_id;
          const importedCount = await this.persistRemoteData({
            apiKey,
            account,
            mapping,
            localAccount,
            lastSyncedAt: mapping.last_synced_at,
          });
          return { importedCount };
        } catch {
          return mapping.remote_account_id;
        }
      }),
    );

    const errors: string[] = [];
    let accountsSynced = 0;
    let newUncategorizedCount = 0;
    for (const result of results) {
      if (typeof result === 'string') {
        errors.push(result);
        this.logger.warn(
          `${this.providerName} account sync failed for ${result}`,
        );
      } else {
        accountsSynced += 1;
        newUncategorizedCount += result.importedCount;
      }
    }
    return { accountsSynced, errors, newUncategorizedCount };
  }

  async unlinkAccount({
    userId,
    accountId: remoteAccountId,
  }: ProviderIdentity & { accountId: string }): Promise<void> {
    const result = await this.remoteAccounts.update(
      {
        provider: this.provider,
        user_id: userId,
        remote_account_id: remoteAccountId,
      },
      { is_linked: false },
    );
    if (!result.affected) throw new NotFoundException();
  }

  private async importRemoteAccount(
    userId: string,
    apiKey: string,
    account: TAccount,
  ): Promise<ConnectedAccount> {
    const remoteId = String(account.id);
    const mapping = await this.remoteAccounts.findOne({
      where: {
        provider: this.provider,
        user_id: userId,
        remote_account_id: remoteId,
      },
    });

    if (mapping) {
      const localAccount = await this.accounts.findOne({
        where: { id: mapping.guallet_account_id, user_id: userId },
      });
      if (!localAccount) {
        throw new NotFoundException('Linked Guallet account not found');
      }
      await this.persistRemoteData({ apiKey, account, mapping, localAccount });
      await this.remoteAccounts.update({ id: mapping.id }, { is_linked: true });
      return mapping;
    }

    const balance = await this.fetchBalance(apiKey, account);
    const created = await this.accounts.manager.transaction(async (manager) => {
      const localAccount = await manager.save(Account, {
        user_id: userId,
        name: account.name,
        balance: balance.amount,
        currency: balance.currency || account.currency || 'GBP',
        type: AccountType.UNKNOWN,
        source: AccountSource.IMPORTED,
        source_name: this.providerName,
        institutionId: null,
        properties: null,
      });
      const createdMapping = await manager.save(ConnectedAccount, {
        provider: this.provider,
        user_id: userId,
        remote_account_id: remoteId,
        raw: this.rawAccount(account),
        remote_connection_id: this.remoteConnectionId(account),
        guallet_account_id: localAccount.id,
        is_linked: true,
      });
      return { localAccount, mapping: createdMapping };
    });
    await this.persistRemoteData({
      apiKey,
      account,
      mapping: created.mapping,
      localAccount: created.localAccount,
      balance,
    });
    return created.mapping;
  }

  /**
   * Saves the provider balance and transactions for a linked account.
   */
  private async persistRemoteData({
    apiKey,
    account,
    mapping,
    localAccount,
    balance,
    lastSyncedAt,
  }: {
    apiKey: string;
    account: TAccount;
    mapping: ConnectedAccount;
    localAccount: Account;
    balance?: ProviderBalance;
    lastSyncedAt?: Date | null;
  }): Promise<number> {
    const [currentBalance, transactions] = await Promise.all([
      balance ?? this.fetchBalance(apiKey, account),
      this.fetchTransactions(apiKey, account, lastSyncedAt),
    ]);
    await updateSyncedAccount(this.accounts, localAccount, {
      balance: currentBalance.amount,
      currency:
        currentBalance.currency || account.currency || localAccount.currency,
      source: AccountSource.IMPORTED,
      source_name: this.providerName,
    });

    const importedCount = await persistPersonalProviderTransactions({
      repository: this.transactions,
      accountId: localAccount.id,
      provider: this.provider,
      userId: mapping.user_id,
      remoteAccountId: mapping.remote_account_id,
      currency: localAccount.currency,
      transactions,
    });

    // Not the whole mapping: that would undo an unlink made meanwhile.
    await this.remoteAccounts.update(
      { id: mapping.id },
      {
        raw: this.rawAccount(account) as object,
        remote_connection_id: this.remoteConnectionId(account),
        last_synced_at: new Date(),
      },
    );
    return importedCount;
  }

  private remoteConnectionId(account: TAccount): string | null {
    return account.connection_id == null ? null : String(account.connection_id);
  }
}
