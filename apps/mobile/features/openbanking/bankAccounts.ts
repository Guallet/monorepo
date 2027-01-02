import type { BankAccountDto } from '@guallet/api-client';

export const getAccountDescription = ({
  institutionName,
  currency,
}: BankAccountDto): string =>
  [institutionName, currency].filter(Boolean).join(' · ');

export const canImport = ({
  linkedAccountId,
  status,
}: BankAccountDto): boolean => !linkedAccountId && status !== 'unavailable';
