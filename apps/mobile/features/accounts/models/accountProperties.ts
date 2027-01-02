import {
  AccountTypeDto,
  type AccountDto,
  type CreateAccountRequest,
} from '@guallet/api-client';
import { Currency } from '@guallet/money';
import { formatAccountCurrency } from './account';
import { parseTypedAmount } from './typedAmount';

const propertyKeys = [
  'accountNumber',
  'sortCode',
  'overdraft',
  'interestRate',
  'creditLimit',
  'cycleDay',
  'mortgageAmount',
  'loanAmount',
  'termLength',
] as const;
export type PropertyKey = (typeof propertyKeys)[number];
/** What the form shows: every property as text, blank when there is none. */
export type PropertyValues = Record<PropertyKey, string>;

interface PropertyField {
  key: PropertyKey;
  label: string;
  kind: 'text' | 'amount' | 'percent' | 'years' | 'day';
}

const accountNumber = {
  key: 'accountNumber',
  label: 'Account number',
  kind: 'text',
} as const;
const interestRate = {
  key: 'interestRate',
  label: 'Interest rate (%)',
  kind: 'percent',
} as const;
const termLength = {
  key: 'termLength',
  label: 'Term (years)',
  kind: 'years',
} as const;

const fieldsByType: Partial<Record<AccountTypeDto, PropertyField[]>> = {
  [AccountTypeDto.CURRENT_ACCOUNT]: [
    accountNumber,
    { key: 'sortCode', label: 'Sort code', kind: 'text' },
    { key: 'overdraft', label: 'Overdraft limit', kind: 'amount' },
  ],
  [AccountTypeDto.CREDIT_CARD]: [
    accountNumber,
    interestRate,
    { key: 'creditLimit', label: 'Credit limit', kind: 'amount' },
    { key: 'cycleDay', label: 'Billing cycle day', kind: 'day' },
  ],
  [AccountTypeDto.SAVINGS]: [interestRate],
  [AccountTypeDto.MORTGAGE]: [
    { key: 'mortgageAmount', label: 'Mortgage amount', kind: 'amount' },
    interestRate,
    termLength,
  ],
  [AccountTypeDto.LOAN]: [
    { key: 'loanAmount', label: 'Loan amount', kind: 'amount' },
    interestRate,
    termLength,
  ],
};

export const getPropertyFields = (type: AccountTypeDto): PropertyField[] =>
  fieldsByType[type] ?? [];

type SavedProperties = Partial<Record<string, string | number | null>>;

export function getPropertyValues(account?: AccountDto | null): PropertyValues {
  // A current account keeps its numbers one level deeper than the others.
  const { details, ...properties } = {
    details: {},
    ...account?.properties,
  } as SavedProperties & { details?: SavedProperties | null };
  const saved: SavedProperties = { ...properties, ...details };
  return Object.fromEntries(
    propertyKeys.map((key) => [key, String(saved[key] ?? '')]),
  ) as PropertyValues;
}

const parseNumber = (text: string) => Number(text.trim().replace(',', '.'));

/** The message for a value the API or the user couldn't use, or undefined. */
export function getPropertyError(
  { kind }: PropertyField,
  text: string,
  currency: string,
): string | undefined {
  const value = text.trim();
  if (kind === 'text' || value === '') return undefined;
  if (!/^\d+(?:[.,]\d+)?$/.test(value))
    return 'Enter a number of zero or more.';
  if (kind === 'day') {
    const day = parseNumber(value);
    const isDay = Number.isInteger(day) && day >= 1 && day <= 31;
    return isDay ? undefined : 'Enter a day between 1 and 31.';
  }
  if (kind !== 'amount') {
    return Number.isFinite(parseNumber(value))
      ? undefined
      : 'Enter a shorter number.';
  }
  try {
    parseTypedAmount(value);
  } catch {
    return 'Enter a shorter number.';
  }
  try {
    const { decimalPlaces } = Currency.fromISOCode(currency);
    const decimals = value.split(/[.,]/)[1] ?? '';
    if (decimals.length > decimalPlaces) {
      return `${currency} supports up to ${decimalPlaces} decimal places.`;
    }
  } catch {
    // The form already asks for a valid currency.
  }
  return undefined;
}

/** What the API stores for this type of account; null when nothing is set. */
export function toAccountProperties(
  type: AccountTypeDto,
  values: PropertyValues,
): CreateAccountRequest['properties'] {
  const fields = getPropertyFields(type);
  if (fields.every(({ key }) => values[key].trim() === '')) return null;

  const properties = Object.fromEntries(
    fields.map(({ key, kind }) => {
      const value = values[key].trim();
      if (kind === 'text') return [key, value];
      if (value === '') return [key, null];
      if (kind === 'amount') return [key, parseTypedAmount(value)];
      return [key, parseNumber(value)];
    }),
  );
  if (type !== AccountTypeDto.CURRENT_ACCOUNT) {
    return properties as unknown as CreateAccountRequest['properties'];
  }
  const { overdraft, ...details } = properties;
  return { details, overdraft } as CreateAccountRequest['properties'];
}

/** The properties that are set, ready to show. */
export function getPropertyRows(
  account: AccountDto,
): { label: string; value: string }[] {
  const values = getPropertyValues(account);
  return getPropertyFields(account.type)
    .filter(({ key }) => values[key] !== '')
    .map(({ key, label, kind }) => {
      const value = values[key];
      if (kind === 'amount') {
        return {
          label,
          value: formatAccountCurrency(Number(value), account.currency),
        };
      }
      if (kind === 'percent')
        return { label: 'Interest rate', value: `${value}%` };
      if (kind === 'years') return { label: 'Term', value: `${value} years` };
      return { label, value };
    });
}
