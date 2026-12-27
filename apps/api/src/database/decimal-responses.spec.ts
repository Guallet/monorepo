import { AccountDto } from '../features/accounts/dto/account.dto';
import { Account } from '../features/accounts/entities/account.entity';
import { BudgetDto } from '../features/budgets/dto/budget.dto';
import { Budget } from '../features/budgets/entities/budget.entity';
import { RegularPaymentDto } from '../features/regular-payments/dto/regular-payment.dto';
import { RegularPayment } from '../features/regular-payments/entities/regular-payment.entity';
import { InboxTransactionDto } from '../features/transactions/dto/inbox-transaction.dto';
import { TransactionDto } from '../features/transactions/dto/transaction.dto';
import { InboxTransaction } from '../features/transactions/entities/inbox-transaction.model';
import { Transaction } from '../features/transactions/entities/transaction.entity';

/** PostgreSQL decimals arrive as strings, but the API contract says number. */
describe('Decimal columns in API responses', () => {
  const row = <T>(columns: object) => columns as T;

  it.each([
    [
      'account',
      () => AccountDto.fromDomain(row<Account>({ balance: '-100.50' })).balance,
    ],
    [
      'budget',
      () =>
        BudgetDto.fromDomain(
          row<Budget>({ amount: '-100.50', categories: [] }),
          0,
        ),
    ],
    [
      'inbox transaction',
      () =>
        InboxTransactionDto.fromDomain(
          row<InboxTransaction>({ amount: '-100.50' }),
        ),
    ],
    [
      'transaction',
      () => TransactionDto.fromDomain(row<Transaction>({ amount: '-100.50' })),
    ],
    [
      'regular payment',
      () =>
        RegularPaymentDto.fromDomain(
          row<RegularPayment>({ amount: '-100.50' }),
        ),
    ],
  ])('returns the amount of a %s as a number', (_name, response) => {
    expect(response().amount).toBe(-100.5);
  });
});
