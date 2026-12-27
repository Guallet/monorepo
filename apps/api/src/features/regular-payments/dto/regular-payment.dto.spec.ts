import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRegularPaymentDto } from './create-regular-payment.dto';
import { UpdateRegularPaymentDto } from './update-regular-payment.dto';
import { RegularPaymentDto } from './regular-payment.dto';
import {
  RecurrenceCadence,
  RecurringPaymentType,
  RegularPayment,
} from '../entities/regular-payment.entity';

describe('regular payment contracts', () => {
  it('accepts explicit clearing and rejects malformed dates and categories', async () => {
    expect(
      await validate(
        plainToInstance(UpdateRegularPaymentDto, {
          startDate: null,
          categoryId: null,
        }),
      ),
    ).toEqual([]);
    const errors = await validate(
      plainToInstance(UpdateRegularPaymentDto, {
        startDate: 'not a date',
        categoryId: 'not a uuid',
      }),
    );
    expect(errors.map((error) => error.property).sort()).toEqual([
      'categoryId',
      'startDate',
    ]);
    expect(
      await validate(
        plainToInstance(CreateRegularPaymentDto, {
          name: 'Spotify',
          amount: 10,
          currency: 'GBP',
          cadence: RecurrenceCadence.MONTHLY,
          type: RecurringPaymentType.SUBSCRIPTION,
          startDate: null,
        }),
      ),
    ).toEqual([]);
  });
  it.each([
    ['2032-02-29', true],
    ['2031-04-30T22:59:59.999Z', true],
    ['2031-04-31', false],
    ['2031-02-29T10:00:00Z', false],
  ])(
    'checks that the start date %s is a real one',
    async (startDate, valid) => {
      for (const dto of [CreateRegularPaymentDto, UpdateRegularPaymentDto]) {
        const errors = await validate(plainToInstance(dto, { startDate }));
        expect(errors.some((error) => error.property === 'startDate')).toBe(
          !valid,
        );
      }
    },
  );
  it('serialises decimal amounts and category IDs without a loaded relation', () => {
    const entity = Object.assign(new RegularPayment(), {
      id: 'payment',
      name: 'Spotify',
      amount: '10.99',
      categoryId: 'category',
      startDate: null,
    });
    const dto = RegularPaymentDto.fromDomain(entity);
    expect(dto.amount).toBe(10.99);
    expect(dto.categoryId).toBe('category');
    expect(dto.startDate).toBeUndefined();
  });
});
