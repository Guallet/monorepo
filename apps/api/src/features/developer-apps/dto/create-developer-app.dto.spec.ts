import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDeveloperAppDto } from './create-developer-app.dto';
import { UpdateDeveloperAppDto } from './update-developer-app.dto';

const errorsFor = async (
  type: typeof CreateDeveloperAppDto | typeof UpdateDeveloperAppDto,
  body: Record<string, unknown>,
) => {
  const errors = await validate(plainToInstance(type, body));
  return errors.map((error) => error.property);
};

const VALID = {
  name: 'Budget sync',
  type: 'confidential',
  redirectUris: ['https://app.example.test/callback'],
  homepageUrl: 'https://app.example.test',
  privacyPolicyUrl: null,
};

describe('CreateDeveloperAppDto', () => {
  it('accepts a valid request', async () => {
    await expect(errorsFor(CreateDeveloperAppDto, VALID)).resolves.toEqual([]);
  });

  it('trims the name and refuses a blank or long one', async () => {
    await expect(
      errorsFor(CreateDeveloperAppDto, { ...VALID, name: '  ' }),
    ).resolves.toEqual(['name']);
    await expect(
      errorsFor(CreateDeveloperAppDto, { ...VALID, name: 'x'.repeat(65) }),
    ).resolves.toEqual(['name']);
  });

  it.each(['\u200B\u200B', '...', 'Bank\u202Eppa', 'Bank\nGuallet'])(
    'refuses the misleading name %j',
    async (name) => {
      await expect(
        errorsFor(CreateDeveloperAppDto, { ...VALID, name }),
      ).resolves.toEqual(['name']);
    },
  );

  it('accepts names in any script', async () => {
    await expect(
      errorsFor(CreateDeveloperAppDto, { ...VALID, name: '家計簿 👨‍👩‍👧' }),
    ).resolves.toEqual([]);
  });

  it('refuses an unknown type', async () => {
    await expect(
      errorsFor(CreateDeveloperAppDto, { ...VALID, type: 'trusted' }),
    ).resolves.toEqual(['type']);
  });

  it('needs between 1 and 10 distinct redirect URIs', async () => {
    for (const redirectUris of [
      [],
      ['https://a.test/cb', 'https://a.test/cb'],
      Array.from({ length: 11 }, (_, i) => `https://a.test/${i}`),
    ]) {
      await expect(
        errorsFor(CreateDeveloperAppDto, { ...VALID, redirectUris }),
      ).resolves.toEqual(['redirectUris']);
    }
  });

  it('accepts custom-scheme redirect URIs, which the provider checks', async () => {
    await expect(
      errorsFor(CreateDeveloperAppDto, {
        ...VALID,
        type: 'public',
        redirectUris: ['com.example.app:/callback'],
      }),
    ).resolves.toEqual([]);
  });

  it('needs https for the app’s own URLs', async () => {
    await expect(
      errorsFor(CreateDeveloperAppDto, {
        ...VALID,
        homepageUrl: 'http://app.example.test',
        termsUrl: 'javascript:alert(1)',
      }),
    ).resolves.toEqual(['homepageUrl', 'termsUrl']);
  });

  it('refuses restricted fields such as skip_consent', async () => {
    // As the app's global ValidationPipe does.
    const errors = await validate(
      plainToInstance(CreateDeveloperAppDto, { ...VALID, skip_consent: true }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((error) => error.property)).toEqual(['skip_consent']);
  });
});

describe('UpdateDeveloperAppDto', () => {
  it('accepts an empty update and a URL set to null', async () => {
    await expect(errorsFor(UpdateDeveloperAppDto, {})).resolves.toEqual([]);
    await expect(
      errorsFor(UpdateDeveloperAppDto, { homepageUrl: null }),
    ).resolves.toEqual([]);
  });

  it('validates the fields it is sent', async () => {
    await expect(
      errorsFor(UpdateDeveloperAppDto, { name: '', redirectUris: [] }),
    ).resolves.toEqual(['name', 'redirectUris']);
  });
});

describe('UpdateDeveloperAppDto required fields', () => {
  it('may leave them out, but not clear them', async () => {
    await expect(errorsFor(UpdateDeveloperAppDto, {})).resolves.toEqual([]);
    await expect(
      errorsFor(UpdateDeveloperAppDto, { name: null, redirectUris: null }),
    ).resolves.toEqual(['name', 'redirectUris']);
  });
});
