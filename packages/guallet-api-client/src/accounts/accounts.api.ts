import {
  AccountChartsDto,
  AccountConnectionDto,
  AccountDto,
  CreateAccountRequest,
  UpdateAccountRequest,
} from './accounts.models';
import { GualletClientImpl } from './../GualletClient';
import { toCalendarDay } from './../transactions/transactions.api';
import { TransactionDto } from './../transactions/transactions.models';

const ACCOUNTS_PATH = 'accounts';

export class AccountsApi {
  constructor(private readonly client: GualletClientImpl) {}

  async getAll(): Promise<AccountDto[]> {
    return await this.client.get<AccountDto[]>({
      path: ACCOUNTS_PATH,
    });
  }

  async get(accountId: string): Promise<AccountDto> {
    return await this.client.get<AccountDto>({
      path: `${ACCOUNTS_PATH}/${accountId}`,
    });
  }

  async getAccountConnection(
    accountId: string,
  ): Promise<AccountConnectionDto | Record<string, never>> {
    return await this.client.get<AccountConnectionDto | Record<string, never>>({
      path: `${ACCOUNTS_PATH}/${encodeURIComponent(accountId)}/connection`,
    });
  }

  async create(account: CreateAccountRequest): Promise<AccountDto> {
    return await this.client.post<AccountDto, CreateAccountRequest>({
      path: ACCOUNTS_PATH,
      payload: account,
    });
  }

  async update(
    accountId: string,
    account: UpdateAccountRequest,
  ): Promise<AccountDto> {
    return await this.client.patch<AccountDto, UpdateAccountRequest>({
      path: `${ACCOUNTS_PATH}/${accountId}`,
      payload: account,
    });
  }

  async delete(accountId: string): Promise<void> {
    return await this.client.fetch_delete({
      path: `${ACCOUNTS_PATH}/${accountId}`,
    });
  }

  async getAccountChartData(
    accountId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<AccountChartsDto> {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate.toISOString());
    if (endDate) params.append('endDate', endDate.toISOString());

    const basePath = `${ACCOUNTS_PATH}/${accountId}/charts`;
    const query = params.toString();
    const path = query ? `${basePath}?${query}` : basePath;

    return await this.client.get<AccountChartsDto>({
      path,
    });
  }

  /**
   * Gets the transactions of an account, newest first. Both days are included.
   * The range can have up to 366 days.
   * The API uses the start of the current month and today for the ones left out.
   */
  async getAccountTransactions(
    accountId: string,
    { startDate, endDate }: { startDate?: Date; endDate?: Date } = {},
  ): Promise<TransactionDto[]> {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', toCalendarDay(startDate));
    if (endDate) params.append('endDate', toCalendarDay(endDate));

    const basePath = `${ACCOUNTS_PATH}/${accountId}/transactions`;
    const query = params.toString();
    const path = query ? `${basePath}?${query}` : basePath;

    return await this.client.get<TransactionDto[]>({ path });
  }
}
