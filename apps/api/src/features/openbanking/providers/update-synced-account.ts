import { NotFoundException } from '@nestjs/common';
import { Account } from 'src/features/accounts/entities/account.entity';
import type { ConnectedAccount } from 'src/features/openbanking/entities/connected-account.entity';
import type { Repository } from 'typeorm';

/** The account columns a bank provider owns. The user owns the others. */
type SyncedColumns = Pick<
  Account,
  'balance' | 'currency' | 'source' | 'source_name'
>;

/**
 * Writes what a bank provider reported to a linked account, and to `account`,
 * with the currency code in upper case.
 *
 * Never save the entity instead: it was read before the calls to the provider,
 * so saving it would undo edits made since, or re-create a deleted account. One
 * UPDATE also takes the row lock, so it waits for a balance edit in progress.
 */
export async function updateSyncedAccount(
  accounts: Repository<Account>,
  account: Account,
  columns: Partial<SyncedColumns>,
): Promise<void> {
  const values = columns.currency
    ? { ...columns, currency: columns.currency.toUpperCase() }
    : columns;
  const { affected } = await accounts.update(
    { id: account.id, user_id: account.user_id },
    values,
  );
  if (!affected) throw new NotFoundException('Linked account not found');
  if (values.currency && values.currency !== account.currency.toUpperCase()) {
    // A saving goal uses the currency of its accounts, so it follows its only
    // one. Goals keep their account ids as text, separated by commas.
    await accounts.manager.query(
      `UPDATE "saving_goals" SET "currency" = $1 WHERE "userId" = $2 AND "accounts" = $3`,
      [values.currency, account.user_id, account.id],
    );
  }
  Object.assign(account, values);
}

/**
 * Writes some columns of the link between a bank account and a Guallet account.
 *
 * Never save the entity instead: that would undo an unlink made meanwhile. The
 * link is removed with its account, so without it the sync has failed.
 */
export async function updateLink(
  links: Repository<ConnectedAccount>,
  id: string,
  columns: Parameters<Repository<ConnectedAccount>['update']>[1],
): Promise<void> {
  const { affected } = await links.update({ id }, columns);
  if (!affected) throw new NotFoundException('Linked account not found');
}
