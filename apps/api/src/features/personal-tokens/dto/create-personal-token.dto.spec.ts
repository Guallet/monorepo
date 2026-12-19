import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePersonalTokenDto } from './create-personal-token.dto';

const errorsFor = async (body: Record<string, unknown>) => {
  const dto = plainToInstance(CreatePersonalTokenDto, body);
  const errors = await validate(dto);
  return errors.map((error) => error.property);
};

const VALID = {
  name: 'Sync script',
  scopes: ['transactions:read', 'accounts:read'],
  expiresInDays: 30,
};

describe('CreatePersonalTokenDto', () => {
  it('accepts a valid request', async () => {
    await expect(errorsFor(VALID)).resolves.toEqual([]);
  });

  it('trims the name and refuses a blank one', async () => {
    await expect(errorsFor({ ...VALID, name: '   ' })).resolves.toEqual([
      'name',
    ]);
  });

  it('refuses a name over 64 characters', async () => {
    await expect(
      errorsFor({ ...VALID, name: 'x'.repeat(65) }),
    ).resolves.toEqual(['name']);
  });

  it.each([
    [[]],
    [['guallet:read']],
    [['offline_access']],
    [['transactions:read', 'transactions:read']],
    ['transactions:read'],
  ])('refuses the scopes %j', async (scopes) => {
    await expect(errorsFor({ ...VALID, scopes })).resolves.toEqual(['scopes']);
  });

  it.each([0, 1, 14, 366, '30', undefined])(
    'refuses an expiry of %j days',
    async (expiresInDays) => {
      await expect(errorsFor({ ...VALID, expiresInDays })).resolves.toEqual([
        'expiresInDays',
      ]);
    },
  );
});
