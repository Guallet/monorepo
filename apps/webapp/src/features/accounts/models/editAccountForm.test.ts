import { AccountTypeDto } from '@guallet/api-client';
import { describe, expect, it } from 'vitest';
import { toUpdateAccountRequest } from './editAccountForm';

const opened = {
  name: 'Current',
  currency: 'GBP',
  account_type: AccountTypeDto.CURRENT_ACCOUNT,
  balance: 100,
  balanceTransactionCheck: true,
  institution_id: null,
};

describe('toUpdateAccountRequest', () => {
  it('leaves the balance out of a rename, as a sync may have changed it', () => {
    expect(toUpdateAccountRequest({ ...opened, name: 'Main' }, opened)).toEqual(
      {
        name: 'Main',
        type: AccountTypeDto.CURRENT_ACCOUNT,
        currency: 'GBP',
        institution_id: null,
      },
    );
  });

  it.each([
    [{ balance: 150 }, 150, true],
    [{ balance: 0 }, 0, true],
    [{ balance: 150, balanceTransactionCheck: false }, 150, false],
    [{ balance: 150, currency: 'EUR' }, 150, false],
    [{ balance: 150, currency: 'gbp' }, 150, true],
  ])('sends the edited balance of %o', (edit, balance, adjustment) => {
    expect(
      toUpdateAccountRequest({ ...opened, ...edit }, opened),
    ).toMatchObject({ balance, create_balance_transaction: adjustment });
  });
});
