import { ValidationPipe } from '@nestjs/common';
import { CreateSavingGoalDto } from './create-saving-goal.dto';
import { UpdateSavingGoalDto } from './update-saving-goal.dto';

const goal = {
  name: 'Holiday',
  targetAmount: 100,
  accounts: ['7f1d3a52-6c0e-4a5b-9a3f-0d8f5b1c2e44'],
};

describe.each([CreateSavingGoalDto, UpdateSavingGoalDto])(
  '%o targetDate',
  (metatype) => {
    const validate = (targetDate: unknown) =>
      new ValidationPipe({ transform: true }).transform(
        { ...goal, targetDate },
        { type: 'body', metatype },
      );

    it.each(['2032-02-29', '2031-04-30', '2031-04-30T22:59:59.999Z', null])(
      'accepts %s',
      async (targetDate) => {
        await expect(validate(targetDate)).resolves.toMatchObject({
          targetDate,
        });
      },
    );

    it.each(['2031-04-31', '2031-02-29', '2031-04-31T10:00:00Z', '2031-13-01'])(
      'rejects %s, which is not a real date',
      async (targetDate) => {
        await expect(validate(targetDate)).rejects.toMatchObject({
          response: { message: [expect.stringContaining('targetDate')] },
        });
      },
    );
  },
);
