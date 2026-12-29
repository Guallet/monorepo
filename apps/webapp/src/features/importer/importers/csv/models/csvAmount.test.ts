import { describe, expect, it } from 'vitest';
import { findAmountIssue, readCsvAmount } from './csvAmount';

describe('readCsvAmount', () => {
  it('reads amounts in the chosen format', () => {
    expect(readCsvAmount('1,234', '1,234.56')).toBe(1234);
    expect(readCsvAmount('1,234', '1.234,56')).toBe(1.234);
    expect(readCsvAmount('-115,53', null)).toBe(-115.53);
  });

  it('returns null for amounts that cannot be imported', () => {
    expect(readCsvAmount('1,234', null)).toBeNull();
    expect(readCsvAmount('0x10', null)).toBeNull();
    expect(readCsvAmount(undefined, null)).toBeNull();
    expect(readCsvAmount('1.5', null, 'JPY')).toBeNull();
  });
});

describe('findAmountIssue', () => {
  it('finds ambiguous amounts in any row until a format is chosen', () => {
    const amounts = ['1.50', '2.50', '1,234'];
    expect(findAmountIssue(amounts, null, 1)).toBe('ambiguous');
    expect(findAmountIssue(amounts, '1,234.56', 3)).toBeNull();
  });

  it('checks a sample for values that are not amounts', () => {
    expect(findAmountIssue(['Coffee', '1.50'], null, 1)).toBe('invalid');
    expect(findAmountIssue(['1.50', '1e999'], null, 1)).toBeNull();
    expect(findAmountIssue([], null, 1)).toBeNull();
  });
});
