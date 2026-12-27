import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTransactionDto } from './create-transaction.dto';
import { UpdateTransactionDto } from './update-transaction.dto';

describe.each([CreateTransactionDto, UpdateTransactionDto])(
  '%o date',
  (dto) => {
    it.each([
      ['2032-02-29', true],
      ['2031-04-30T22:59:59.999Z', true],
      ['2031-04-31', false],
      ['2031-02-29T10:00:00Z', false],
    ])('checks that %s is a real one', async (date, valid) => {
      const errors = await validate(plainToInstance(dto, { date }));
      expect(errors.some(({ property }) => property === 'date')).toBe(!valid);
    });
  },
);
