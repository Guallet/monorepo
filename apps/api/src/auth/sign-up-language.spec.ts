import { EventEmitter2 } from '@nestjs/event-emitter';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { createAuth } from './better-auth';

const baseUrl = 'https://api.example.com';
const email = 'new@example.com';

function setup() {
  const eventEmitter = new EventEmitter2();
  const created: { language?: string | null }[] = [];
  const codes: string[] = [];
  eventEmitter.on('user.created', (event: { language?: string | null }) => {
    created.push(event);
  });
  eventEmitter.on('auth.email.otp', ({ otp }: { otp: string }) => {
    codes.push(otp);
  });
  const { options } = createAuth({
    authConfig: {
      baseUrl,
      allowedOrigins: [baseUrl],
      secret: 'test-only-secret-for-sign-up-language-integration-tests',
      socialProviders: {
        google: { clientId: 'client-id', clientSecret: 'client-secret' },
      },
    },
    databaseConfig: {
      host: 'localhost',
      port: 5432,
      username: '',
      password: '',
      database: '',
      ssl: false,
    },
    eventEmitter,
  });
  const auth = betterAuth({
    ...options,
    database: memoryAdapter({
      users: [],
      auth_accounts: [],
      session: [],
      verification: [],
    }),
  });
  return {
    codes,
    created,
    post: (path: string, body: object, language?: string) =>
      auth.handler(
        new Request(`${baseUrl}/auth${path}`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: baseUrl,
            ...(language ? { 'accept-language': language } : {}),
          },
          body: JSON.stringify(body),
        }),
      ),
    get: (path: string, headers: Record<string, string>) =>
      auth.handler(new Request(`${baseUrl}/auth${path}`, { headers })),
    readUser: async () => {
      const { internalAdapter } = await auth.$context;
      const found = await internalAdapter.findUserByEmail(email);
      return found?.user as { language?: string | null } | undefined;
    },
  };
}

const signUp = { name: 'Ana', email, password: 'test-password' };

describe('Language of new users', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['es', 'es'],
    ['es-MX,en;q=0.8', 'es'],
    ['en-GB', 'en'],
  ])('is the app language with a password (%s)', async (header, language) => {
    const account = setup();
    const response = await account.post('/sign-up/email', signUp, header);

    expect(response.status).toBe(200);
    expect(await account.readUser()).toMatchObject({ language });
    expect(account.created).toEqual([expect.objectContaining({ language })]);
  });

  it.each([undefined, 'fr-FR'])(
    'stays empty when it is missing or unsupported (%s)',
    async (header) => {
      const account = setup();
      const response = await account.post('/sign-up/email', signUp, header);
      const user = await account.readUser();

      expect(response.status).toBe(200);
      expect(user).toBeDefined();
      expect(user?.language ?? null).toBeNull();
    },
  );

  it('cannot be set through the request body', async () => {
    const account = setup();
    const response = await account.post(
      '/sign-up/email',
      { ...signUp, language: 'en' },
      'es',
    );

    expect(response.status).toBe(400);
    expect(await account.readUser()).toBeUndefined();
  });

  it('is the app language with an email code', async () => {
    const account = setup();
    await account.post('/email-otp/send-verification-otp', {
      email,
      type: 'sign-in',
    });
    await account.post(
      '/sign-in/email-otp',
      { email, otp: account.codes[0] },
      'es',
    );

    expect(await account.readUser()).toMatchObject({ language: 'es' });
  });

  it('is the app language with Google, not the browser one', async () => {
    const account = setup();
    const started = await account.post(
      '/sign-in/social',
      { provider: 'google', callbackURL: `${baseUrl}/done` },
      'es',
    );
    const { url } = (await started.json()) as { url: string };
    const state = new URL(url).searchParams.get('state')!;

    const payload = Buffer.from(
      JSON.stringify({ sub: '1', email, email_verified: true, name: 'Ana' }),
    ).toString('base64url');
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            access_token: 'token',
            token_type: 'Bearer',
            id_token: `e30.${payload}.signature`,
          }),
        ),
      ),
    );
    const finished = await account.get(
      `/callback/google?code=code&state=${encodeURIComponent(state)}`,
      {
        'accept-language': 'en-US',
        cookie: started.headers
          .getSetCookie()
          .map((cookie) => cookie.split(';')[0])
          .join('; '),
      },
    );

    expect(finished.headers.get('location')).toBe(`${baseUrl}/done`);
    expect(await account.readUser()).toMatchObject({ language: 'es' });
  });
});
