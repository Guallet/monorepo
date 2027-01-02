import { AccountTypeDto, type AccountDto } from '@guallet/api-client';
import { describe, expect, it } from 'vitest';
import {
  getPropertyError,
  getPropertyFields,
  getPropertyRows,
  getPropertyValues,
  toAccountProperties,
  type PropertyKey,
} from './accountProperties';

const current = {
  type: AccountTypeDto.CURRENT_ACCOUNT,
  currency: 'GBP',
  properties: {
    details: { accountNumber: '12345678', sortCode: '01-02-03' },
    overdraft: 500,
  },
} as AccountDto;
const blank = getPropertyValues(null);
const errorOf = (
  type: AccountTypeDto,
  key: PropertyKey,
  text: string,
  currency = 'GBP',
) => {
  const field = getPropertyFields(type).find((item) => item.key === key)!;
  return getPropertyError(field, text, currency);
};

describe('account properties', () => {
  it('reads and writes back a current account', () => {
    const values = getPropertyValues(current);
    expect(values).toMatchObject({
      accountNumber: '12345678',
      sortCode: '01-02-03',
      overdraft: '500',
    });
    expect(toAccountProperties(current.type, values)).toEqual(
      current.properties,
    );
  });

  it('sends only the fields of the type, with null for blank numbers', () => {
    expect(
      toAccountProperties(AccountTypeDto.CREDIT_CARD, {
        ...blank,
        interestRate: '21,9',
        loanAmount: '1000',
      }),
    ).toEqual({
      accountNumber: '',
      interestRate: 21.9,
      creditLimit: null,
      cycleDay: null,
    });
  });

  it('sends null when there is nothing to store', () => {
    expect(toAccountProperties(AccountTypeDto.LOAN, blank)).toBeNull();
    expect(toAccountProperties(AccountTypeDto.PENSION, blank)).toBeNull();
  });

  it('validates numbers, days and the precision of the currency', () => {
    const { CREDIT_CARD, LOAN } = AccountTypeDto;
    expect(errorOf(CREDIT_CARD, 'interestRate', '')).toBeUndefined();
    expect(errorOf(CREDIT_CARD, 'interestRate', '21.95')).toBeUndefined();
    expect(errorOf(CREDIT_CARD, 'interestRate', '9'.repeat(310))).toBeDefined();
    expect(errorOf(LOAN, 'termLength', '9'.repeat(310))).toBeDefined();
    expect(errorOf(CREDIT_CARD, 'interestRate', '-1')).toBeDefined();
    expect(errorOf(CREDIT_CARD, 'cycleDay', '31')).toBeUndefined();
    expect(errorOf(CREDIT_CARD, 'cycleDay', '32')).toBeDefined();
    expect(errorOf(CREDIT_CARD, 'cycleDay', '1.5')).toBeDefined();
    expect(errorOf(LOAN, 'loanAmount', '10,50')).toBeUndefined();
    expect(errorOf(LOAN, 'loanAmount', '10.5', 'JPY')).toBeDefined();
    // It would be stored as ...992.
    expect(errorOf(LOAN, 'loanAmount', '9007199254740993')).toBeDefined();
  });

  it('shows only what is set', () => {
    expect(getPropertyRows(current)).toEqual([
      { label: 'Account number', value: '12345678' },
      { label: 'Sort code', value: '01-02-03' },
      { label: 'Overdraft limit', value: '£500.00' },
    ]);
    expect(
      getPropertyRows({ ...current, type: AccountTypeDto.INVESTMENT }),
    ).toEqual([]);
    expect(getPropertyRows({ ...current, properties: null })).toEqual([]);
  });
});
