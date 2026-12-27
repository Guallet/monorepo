import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRegularPaymentDto } from '../features/regular-payments/dto/create-regular-payment.dto';
import { UpdateRegularPaymentDto } from '../features/regular-payments/dto/update-regular-payment.dto';
import { CreateSavingGoalDto } from '../features/saving-goals/dto/create-saving-goal.dto';
import { UpdateSavingGoalDto } from '../features/saving-goals/dto/update-saving-goal.dto';
import { CreateTransactionDto } from '../features/transactions/dto/create-transaction.dto';
import { UpdateTransactionDto } from '../features/transactions/dto/update-transaction.dto';

describe.each([
  [CreateTransactionDto, 'date'],
  [UpdateTransactionDto, 'date'],
  [CreateRegularPaymentDto, 'startDate'],
  [UpdateRegularPaymentDto, 'startDate'],
  [CreateSavingGoalDto, 'targetDate'],
  [UpdateSavingGoalDto, 'targetDate'],
] as const)('%o %s', (dto, property) => {
  const messages = async (value: unknown) => {
    const errors = await validate(plainToInstance(dto, { [property]: value }));
    const error = errors.find((item) => item.property === property);
    return Object.values(error?.constraints ?? {});
  };

  it.each([
    '2031-04-30',
    '2032-02-29',
    '2031-04-30T12:30Z',
    '2031-04-30 10:00:00',
    '2031-04-30T22:59:59.999Z',
    '2031-04-30T12:30:00+01:00',
  ])('accepts %s', async (value) => {
    expect(await messages(value)).toEqual([]);
  });

  it.each([
    // Dates that don't exist
    '2031-04-31',
    '2031-02-29T10:00:00Z',
    // ISO 8601 forms that the services can't parse
    '2031-04-30T',
    '2031-04-30T12:30:00+01',
    '2031-W10',
    '2031-120',
    // Ordinal dates that new Date() reads as months
    '2031-002',
    '2031-012',
    // No day
    '2031-04',
    '2031',
    // Not date strings
    'not a date',
    1935273600000,
  ])('refuses %s', async (value) => {
    expect(await messages(value)).toEqual([
      `${property} must be a real date as YYYY-MM-DD, with an optional ISO 8601 time`,
    ]);
  });
});
