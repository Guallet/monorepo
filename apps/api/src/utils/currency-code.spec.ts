import 'reflect-metadata';
import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { CreateAccountRequest } from 'src/features/accounts/dto/create-account-request.dto';
import { UpdateAccountRequest } from 'src/features/accounts/dto/update-account-request.dto';
import { CreateBudgetDto } from 'src/features/budgets/dto/create-budget.dto';
import { UpdateBudgetDto } from 'src/features/budgets/dto/update-budget.dto';
import { CreateRegularPaymentDto } from 'src/features/regular-payments/dto/create-regular-payment.dto';
import { UpdateRegularPaymentDto } from 'src/features/regular-payments/dto/update-regular-payment.dto';
import { CreateTransactionDto } from 'src/features/transactions/dto/create-transaction.dto';
import { UpdateTransactionDto } from 'src/features/transactions/dto/update-transaction.dto';
import { UserCurrenciesSettingsRequestDto } from 'src/features/users/dto/user-settings.dto';
import { plainToInstance } from 'class-transformer';

describe('currency codes', () => {
  it.each([
    CreateAccountRequest,
    UpdateAccountRequest,
    CreateBudgetDto,
    UpdateBudgetDto,
    CreateRegularPaymentDto,
    UpdateRegularPaymentDto,
    CreateTransactionDto,
    UpdateTransactionDto,
  ])('converts the code in %o', (dto) => {
    expect(plainToInstance(dto as never, { currency: 'gbp' })).toMatchObject({
      currency: 'GBP',
    });
  });

  it('converts the codes in user settings', async () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true });
    const metadata: ArgumentMetadata = {
      type: 'body',
      metatype: UserCurrenciesSettingsRequestDto,
    };

    await expect(
      pipe.transform(
        { default_currency: 'gbp', preferred_currencies: ['eur', 'USD'] },
        metadata,
      ),
    ).resolves.toEqual({
      default_currency: 'GBP',
      preferred_currencies: ['EUR', 'USD'],
    });
    // Values that aren't text still reach the validators.
    await expect(
      pipe.transform({ default_currency: 123 }, metadata),
    ).rejects.toThrow();
  });
});
