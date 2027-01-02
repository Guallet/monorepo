import { ClassificationApi } from './classification';
import { OpenbankingApi } from './openbanking';
import { AccountsApi } from './accounts';
import { BudgetsApi } from './budgets';
import { CategoriesApi } from './categories';
import { InstitutionsApi } from './institutions';
import { TransactionsApi } from './transactions';
import { UserApi } from './user';
import { PropertiesApi } from './properties';
import { SavingGoalsApi } from './savingGoals';
import { SubscriptionsApi } from './subscriptions';
import { DataImporterApi } from './data-importer';
import { DataExporterApi } from './data-exporter';
import { NotificationsApi } from './notifications';
import { ReportsApi } from './reports';
import { RulesApi } from './rules';
import { AiApi } from './ai';
import { PersonalTokensApi } from './personalTokens';
import { DeveloperAppsApi } from './developerApps';
import { ConnectedAppsApi } from './connectedApps';

export interface GualletClient {
  accounts: AccountsApi;
  categories: CategoriesApi;
  institutions: InstitutionsApi;
  transactions: TransactionsApi;
  budgets: BudgetsApi;
  user: UserApi;
  properties: PropertiesApi;
  savingGoals: SavingGoalsApi;
  subscriptions: SubscriptionsApi;
  dataImporter: DataImporterApi;
  dataExporter: DataExporterApi;
  notifications: NotificationsApi;
  reports: ReportsApi;
  rules: RulesApi;
  ai: AiApi;
  openbanking: OpenbankingApi;
  classification: ClassificationApi;
  personalTokens: PersonalTokensApi;
  developerApps: DeveloperAppsApi;
  connectedApps: ConnectedAppsApi;
}

export interface CookieHelper {
  getCookie(): Promise<string | null> | string | null;
}

/**
 * Creates an instance of GualletClient.
 *
 * @remarks
 * This function is used to create a new GualletClient instance with the provided configuration.
 *
 * @param args - The configuration object for the client.
 * @param args.baseUrl - The base URL for the API.
 * @param args.cookieHelper - The helper for reading a stored session cookie.
 *
 * @returns A new instance of GualletClient.
 *
 */
export function createClient({
  baseUrl,
  cookieHelper,
  getLanguage,
}: {
  baseUrl: string;
  cookieHelper?: CookieHelper;
  /** The app's language, or an `Accept-Language` list of them. */
  getLanguage?: () => string | undefined;
}): GualletClient {
  return new GualletClientImpl({
    baseUrl: baseUrl,
    cookieHelper: cookieHelper,
    getLanguage,
  });
}

export class GualletClientImpl implements GualletClient {
  private readonly baseUrl: string;
  private readonly cookieHelper?: CookieHelper;
  private readonly getLanguage?: () => string | undefined;

  accounts: AccountsApi;
  categories: CategoriesApi;
  institutions: InstitutionsApi;
  transactions: TransactionsApi;
  budgets: BudgetsApi;
  user: UserApi;
  properties: PropertiesApi;
  savingGoals: SavingGoalsApi;
  subscriptions: SubscriptionsApi;
  dataImporter: DataImporterApi;
  dataExporter: DataExporterApi;
  notifications: NotificationsApi;
  reports: ReportsApi;
  rules: RulesApi;
  ai: AiApi;
  openbanking: OpenbankingApi;
  classification: ClassificationApi;
  personalTokens: PersonalTokensApi;
  developerApps: DeveloperAppsApi;
  connectedApps: ConnectedAppsApi;

  constructor({
    baseUrl,
    cookieHelper,
    getLanguage,
  }: {
    baseUrl: string;
    cookieHelper?: CookieHelper;
    getLanguage?: () => string | undefined;
  }) {
    this.baseUrl = baseUrl;
    this.cookieHelper = cookieHelper;
    this.getLanguage = getLanguage;

    this.accounts = new AccountsApi(this);
    this.categories = new CategoriesApi(this);
    this.institutions = new InstitutionsApi(this);
    this.transactions = new TransactionsApi(this);
    this.budgets = new BudgetsApi(this);
    this.user = new UserApi(this);
    this.properties = new PropertiesApi(this);
    this.savingGoals = new SavingGoalsApi(this);
    this.subscriptions = new SubscriptionsApi(this);
    this.dataImporter = new DataImporterApi(this);
    this.dataExporter = new DataExporterApi(this);
    this.notifications = new NotificationsApi(this);
    this.reports = new ReportsApi(this);
    this.rules = new RulesApi(this);
    this.personalTokens = new PersonalTokensApi(this);
    this.developerApps = new DeveloperAppsApi(this);
    this.connectedApps = new ConnectedAppsApi(this);
    this.ai = new AiApi(this);
    this.openbanking = new OpenbankingApi(this);
    this.classification = new ClassificationApi(this);
  }

  async get<TDto>({
    path,
    options,
  }: {
    path: string;
    options?: RequestInit;
  }): Promise<TDto> {
    return await this.executeRequest<TDto>({
      method: 'GET',
      path,
      options,
    });
  }

  async post<TDto, TPayload>({
    path,
    payload,
    options,
  }: {
    path: string;
    payload: TPayload;
    options?: RequestInit;
  }): Promise<TDto> {
    return await this.executeRequest<TDto, TPayload>({
      method: 'POST',
      path,
      payload,
      options,
    });
  }

  async put<TDto, TPayload>({
    path,
    payload,
    options,
  }: {
    path: string;
    payload: TPayload;
    options?: RequestInit;
  }): Promise<TDto> {
    return await this.executeRequest<TDto, TPayload>({
      method: 'PUT',
      path,
      payload,
      options,
    });
  }

  async patch<TDto, TPartialPayload>({
    path,
    payload,
    options,
  }: {
    path: string;
    payload: TPartialPayload;
    options?: RequestInit;
  }): Promise<TDto> {
    return await this.executeRequest<TDto, TPartialPayload>({
      method: 'PATCH',
      path,
      payload,
      options,
    });
  }

  async fetch_delete<TDto>({
    path,
    options,
  }: {
    path: string;
    options?: RequestInit;
  }): Promise<TDto> {
    return await this.executeRequest<TDto>({
      method: 'DELETE',
      path,
      options,
    });
  }

  async getRawResponse({ path }: { path: string }): Promise<Response> {
    const { headers, credentials } = await this.getAuthHeaders();
    return await fetch(`${this.baseUrl}/${path}`, {
      method: 'GET',
      mode: 'cors',
      headers,
      credentials,
    });
  }

  // Used for endpoints that stream their response body (e.g. AI chat); the
  // JSON helpers above consume the body, so callers get the raw Response.
  async postRawResponse<TPayload>({
    path,
    payload,
    signal,
  }: {
    path: string;
    payload: TPayload;
    signal?: AbortSignal;
  }): Promise<Response> {
    const { headers, credentials } = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/${path}`, {
      method: 'POST',
      mode: 'cors',
      headers,
      credentials,
      body: JSON.stringify(payload),
      signal,
    });
    this.handleHttpErrors(response);
    return response;
  }

  private async executeRequest<TDto, TRequest = any>({
    method,
    path,
    payload,
    options,
  }: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    path: string;
    payload?: TRequest;
    options?: RequestInit;
  }): Promise<TDto> {
    const { headers, credentials } = await this.getAuthHeaders(
      options?.headers,
    );

    const requestOptions: RequestInit = {
      ...options,
      method: method,
      mode: 'cors',
      headers,
      credentials,
    };

    if (payload) {
      requestOptions.body = JSON.stringify(payload);
    }

    const response = await fetch(`${this.baseUrl}/${path}`, requestOptions);
    this.handleHttpErrors(response);
    // Some endpoints have nothing to return, not only with status 204.
    const body = await response.text();
    if (!body) {
      return undefined as TDto;
    }
    return JSON.parse(body) as TDto;
  }

  private async getAuthHeaders(requestHeaders?: HeadersInit): Promise<{
    headers: Headers;
    credentials: 'include' | 'omit';
  }> {
    const headers = new Headers(requestHeaders);
    headers.set('Content-Type', 'application/json');

    const language = this.getLanguage?.();
    if (language) {
      headers.set('Accept-Language', language);
    }

    const cookie = await this.cookieHelper?.getCookie();
    if (cookie) {
      headers.set('cookie', cookie);
    }

    return {
      headers,
      credentials: cookie ? 'omit' : 'include',
    };
  }

  private handleHttpErrors(response: Response) {
    if (!response.ok) {
      throw new ApiError(response.statusText, response.status, response);
    }
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    private readonly response?: Response,
  ) {
    super(message);
  }

  /**
   * The server's own explanation, in English, if it gave one. The body is only
   * read here, for the callers that show it.
   */
  async readDetail(): Promise<string | undefined> {
    // NestJS sends one message, or a list of them.
    const { message } = await this.readBody<{ message?: unknown }>();
    const detail = Array.isArray(message) ? message.join('. ') : message;
    return typeof detail === 'string' && detail ? detail : undefined;
  }

  /** The JSON object the server answered with, or an empty one. */
  async readBody<T extends object>(): Promise<Partial<T>> {
    if (!this.response || this.response.bodyUsed) {
      return {};
    }
    try {
      return ((await this.response.json()) as T | null) ?? {};
    } catch {
      return {};
    }
  }
}
