import { describe, expect, it } from 'vitest';
import {
  buildAccountMappings,
  getAccountKey,
  getAccountKeys,
  hasAmbiguousDefaultAccount,
} from './csvAccount';

const everyday = { id: 'account-1', name: 'Everyday' };

describe('CSV account mappings', () => {
  it('sends the selected account under "default" without an account column', () => {
    const rows = [{ Amount: '1' }, { Amount: '2' }];
    const keys = getAccountKeys(rows, '');

    expect(keys).toEqual(['default']);
    expect(
      buildAccountMappings(keys, { default: everyday }, 'Imported account'),
    ).toEqual({
      default: { id: 'account-1', name: 'Everyday', shouldCreate: false },
    });
  });

  it.each([
    [['', 'default'], true],
    [['default', '  '], true],
    [[null, 'default'], true],
    [['', '  '], false],
    [['default', 'Savings'], false],
  ])('tells if %j mixes blank cells and "default": %s', (cells, expected) => {
    const rows = cells.map((Account) => ({ Account }));

    expect(hasAmbiguousDefaultAccount(rows, 'Account')).toBe(expected);
    expect(hasAmbiguousDefaultAccount(rows, '')).toBe(false);
  });

  it('keeps the names in the file, also "account", and maps blank cells', () => {
    const rows = [
      { Account: 'account' },
      { Account: 'Savings' },
      { Account: '' },
      { Account: null },
      { Account: '  ' },
      { Account: 'Savings' },
    ];
    const keys = getAccountKeys(rows, 'Account');

    expect(keys).toEqual(['account', 'Savings', 'default']);
    expect(rows.map((row) => getAccountKey(row, 'Account'))).toEqual([
      'account',
      'Savings',
      'default',
      'default',
      'default',
      'Savings',
    ]);
    expect(
      buildAccountMappings(keys, { account: everyday }, 'Imported account'),
    ).toEqual({
      account: { id: 'account-1', name: 'Everyday', shouldCreate: false },
      Savings: { name: 'Savings', shouldCreate: true },
      default: { name: 'Imported account', shouldCreate: true },
    });
  });
});
