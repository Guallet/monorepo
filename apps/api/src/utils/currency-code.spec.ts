import 'reflect-metadata';
import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { getMetadataArgsStorage } from 'typeorm';
import { CreateAccountRequest } from 'src/features/accounts/dto/create-account-request.dto';
import { UpdateAccountRequest } from 'src/features/accounts/dto/update-account-request.dto';
import { Account } from 'src/features/accounts/entities/account.entity';
import { CreateBudgetDto } from 'src/features/budgets/dto/create-budget.dto';
import { UpdateBudgetDto } from 'src/features/budgets/dto/update-budget.dto';
import { Budget } from 'src/features/budgets/entities/budget.entity';
import { CreateRegularPaymentDto } from 'src/features/regular-payments/dto/create-regular-payment.dto';
import { UpdateRegularPaymentDto } from 'src/features/regular-payments/dto/update-regular-payment.dto';
import { RegularPayment } from 'src/features/regular-payments/entities/regular-payment.entity';
import { CreateTransactionDto } from 'src/features/transactions/dto/create-transaction.dto';
import { UpdateTransactionDto } from 'src/features/transactions/dto/update-transaction.dto';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { UserCurrenciesSettingsRequestDto } from 'src/features/users/dto/user-settings.dto';
import { User } from 'src/features/users/entities/user.entity';
import { plainToInstance } from 'class-transformer';
import { currencyCodeTransformer } from './currency-code';

describe('currency codes', () => {
  it('saves codes in upper case and leaves missing ones alone', () => {
    expect(currencyCodeTransformer.to('gbp')).toBe('GBP');
    expect(currencyCodeTransformer.to(['gbp', 'EUR'])).toEqual(['GBP', 'EUR']);
    expect(currencyCodeTransformer.to(null)).toBeNull();
    expect(currencyCodeTransformer.to(undefined)).toBeUndefined();
  });

  it.each([
    [Account, 'currency'],
    [Budget, 'currency'],
    [RegularPayment, 'currency'],
    [Transaction, 'currency'],
    [User, 'default_currency'],
    [User, 'preferred_currencies'],
  ])('converts the %o column %s', (entity, propertyName) => {
    const column = getMetadataArgsStorage().columns.find(
      (item) => item.target === entity && item.propertyName === propertyName,
    );
    expect(column?.options.transformer).toBe(currencyCodeTransformer);
  });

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
