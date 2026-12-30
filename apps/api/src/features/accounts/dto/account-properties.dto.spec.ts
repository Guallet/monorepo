import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAccountRequest } from './create-account-request.dto';
import { UpdateAccountRequest } from './update-account-request.dto';

// The add-account form sends null for every numeric property left blank.
const blankProperties = {
  'credit-card': {
    accountNumber: '',
    interestRate: null,
    creditLimit: null,
    cycleDay: null,
  },
  'savings-account': { interestRate: null },
  mortgage: {
    mortgageAmount: null,
    interestRate: null,
    termLength: null,
  },
  loan: { loanAmount: null, interestRate: null, termLength: null },
};

const options = { whitelist: true, forbidNonWhitelisted: true };

describe('account properties validation', () => {
  it.each(Object.entries(blankProperties))(
    'accepts null numeric properties for a %s',
    async (type, properties) => {
      const body = { name: 'Account', type, currency: 'GBP', properties };
      await expect(
        validate(plainToInstance(CreateAccountRequest, body), options),
      ).resolves.toEqual([]);
      await expect(
        validate(plainToInstance(UpdateAccountRequest, body), options),
      ).resolves.toEqual([]);
    },
  );

  it('accepts numeric properties that are left out', async () => {
    const body = {
      name: 'Card',
      type: 'credit-card',
      currency: 'GBP',
      properties: { accountNumber: '' },
    };
    await expect(
      validate(plainToInstance(CreateAccountRequest, body), options),
    ).resolves.toEqual([]);
  });

  it.each([CreateAccountRequest, UpdateAccountRequest])(
    'ignores the old property value of a mortgage in %o',
    async (Request) => {
      const request = plainToInstance(Request as typeof CreateAccountRequest, {
        name: 'Mortgage',
        type: 'mortgage',
        currency: 'GBP',
        properties: { interestRate: 4, propertyValue: 350000 },
      });

      await expect(validate(request, options)).resolves.toEqual([]);
      expect(JSON.parse(JSON.stringify(request.properties))).toEqual({
        interestRate: 4,
      });
    },
  );

  it('still rejects a non-numeric value', async () => {
    const body = {
      name: 'Card',
      type: 'credit-card',
      currency: 'GBP',
      properties: { ...blankProperties['credit-card'], creditLimit: 'lots' },
    };
    const errors = await validate(
      plainToInstance(CreateAccountRequest, body),
      options,
    );
    expect(errors.map((error) => error.property)).toEqual(['properties']);
  });
});
