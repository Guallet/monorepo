import { AccountTypeDto, UpdateAccountRequest } from '@guallet/api-client';
import type { TFunction } from 'i18next';
import { z } from 'zod';
import { isSameCurrency } from './isSameCurrency';

export const createEditAccountFormDataSchema = (t: TFunction) =>
  z.object({
    name: z.string().min(1, {
      message: t(
        'feature.accounts.validation.name',
        'Account name is required',
      ),
    }),
    currency: z.string().min(1),
    account_type: z.enum(AccountTypeDto).default(AccountTypeDto.UNKNOWN),
    balance: z.number().default(0),
    balanceTransactionCheck: z.boolean().default(true),
    institution_id: z.string().nullable(),
  });
export type EditAccountFormData = z.infer<
  ReturnType<typeof createEditAccountFormDataSchema>
>;

/**
 * `initial` is what the form opened with, not the current account: a bank sync
 * can change the balance meanwhile, and sending the old one would undo that.
 */
export function toUpdateAccountRequest(
  data: EditAccountFormData,
  initial: Pick<EditAccountFormData, 'balance' | 'currency'>,
): UpdateAccountRequest {
  return {
    name: data.name,
    type: data.account_type,
    currency: data.currency,
    ...(data.balance !== initial.balance && {
      balance: data.balance,
      // Balances in two currencies have no difference to record.
      create_balance_transaction:
        data.balanceTransactionCheck &&
        isSameCurrency(data.currency, initial.currency),
    }),
    // null removes the institution from the account.
    institution_id: data.institution_id,
  };
}
