import type { BankProvider } from '../openbanking/openbanking.models';

export type AccountDto = {
  id: string;
  name: string;
  balance: { amount: number; currency: string };
  currency: string;
  type: AccountTypeDto;
  institutionId: string | null;
  source?: 'manual' | 'imported' | 'synced' | 'unknown';
  sourceName?: string | null;
  properties?:
    | CurrentAccountProperties
    | CreditCardProperties
    | SavingAccountProperties
    | MortgageAccountProperties
    | LoanAccountProperties
    | null;
};

/** Connection details returned for a linked account. */
export type AccountConnectionDto = {
  id: string;
  providerId: BankProvider;
  remoteAccountId: string;
  lastRefresh: string | null;
  daysRemaining: number | null;
  status: 'connected' | 'expired' | 'connectionError';
};

export enum AccountTypeDto {
  CURRENT_ACCOUNT = 'current-account',
  CREDIT_CARD = 'credit-card',
  SAVINGS = 'savings-account',
  INVESTMENT = 'investment',
  MORTGAGE = 'mortgage',
  LOAN = 'loan',
  PENSION = 'pension',
  UNKNOWN = 'unknown',
}

export enum AccountSourceDto {
  MANUAL = 'manual',
  IMPORTED = 'imported',
  SYNCED = 'synced',
  UNKNOWN = 'unknown',
}

export type CreateAccountRequest = {
  name: string;
  type: AccountTypeDto;
  currency: string;
  initial_balance?: number | null;
  create_balance_transaction?: boolean | null;
  institution_id?: string | null;
  source?: AccountSourceDto | null;
  source_name?: string | null;
  properties?:
    | CurrentAccountProperties
    | CreditCardProperties
    | SavingAccountProperties
    | MortgageAccountProperties
    | LoanAccountProperties
    | null;
};

// PATCH still requires name, type and currency (see the API's validators).
export type UpdateAccountRequest = {
  name: string;
  type: AccountTypeDto;
  currency: string;
  balance?: number | null;
  create_balance_transaction?: boolean | null;
  institution_id?: string | null;
  properties?:
    | CurrentAccountProperties
    | CreditCardProperties
    | SavingAccountProperties
    | MortgageAccountProperties
    | LoanAccountProperties
    | null;
};

export interface CurrentAccountProperties {
  details: {
    accountNumber: string;
    sortCode: string;
  };
  overdraft?: number | null;
}

export interface CreditCardProperties {
  accountNumber: string;
  interestRate?: number | null;
  creditLimit?: number | null;
  cycleDay?: number | null;
}

export interface SavingAccountProperties {
  interestRate?: number | null;
}

export interface MortgageAccountProperties {
  propertyValue?: number | null;
  mortgageAmount?: number | null;
  interestRate?: number | null;
  termLength?: number | null;
}

export interface LoanAccountProperties {
  loanAmount?: number | null;
  interestRate?: number | null;
  termLength?: number | null;
}

export interface BalanceHistoryPoint {
  date: string;
  balance: number;
}

export interface AccountChartsDto {
  startDate: string;
  endDate: string;
  chart: AccountChartData[];
  balanceHistory: BalanceHistoryPoint[];
}

export interface AccountChartData {
  month: number;
  year: number;
  total_in: number;
  total_out: number;
}
