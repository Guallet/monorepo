import { EventEmitter2 } from '@nestjs/event-emitter';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { createAuth } from './better-auth';

const baseUrl = 'https://api.example.com';
const email = 'original@example.com';
const newEmail = 'new@example.com';

async function setup(verified: boolean) {
  const eventEmitter = new EventEmitter2();
  const messages: { to: string; url: string }[] = [];
  eventEmitter.on(
    'auth.email.verification',
    (message: { to: string; url: string }) => {
      messages.push(message);
    },
  );
  const { options } = createAuth({
    authConfig: {
      baseUrl,
      allowedOrigins: [baseUrl],
      secret: 'test-only-secret-for-email-change-integration-tests',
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
  const { headers, response } = await auth.api.signUpEmail({
    body: { name: 'Test', email, password: 'test-password' },
    returnHeaders: true,
  });
  const { internalAdapter } = await auth.$context;
  const id = response.user.id;
  if (verified) await internalAdapter.updateUser(id, { emailVerified: true });

  return {
    messages,
    readUser: () => internalAdapter.findUserById(id),
    requestChange: () =>
      auth.api.changeEmail({
        headers: {
          cookie: headers
            .getSetCookie()
            .map((c) => c.split(';')[0])
            .join('; '),
        },
        body: { newEmail, callbackURL: '/done' },
      }),
    confirm: () => auth.handler(new Request(messages[0].url)),
  };
}

describe('Better Auth email changes', () => {
  afterEach(() => vi.useRealTimers());

  it.each([true, false])(
    'waits for the new address to confirm (verified=%s)',
    async (verified) => {
      const account = await setup(verified);
      await account.requestChange();
      expect(account.messages).toEqual([
        { to: newEmail, url: expect.stringContaining('/auth/verify-email?') },
      ]);
      expect(await account.readUser()).toMatchObject({
        email,
        emailVerified: verified,
      });
      const result = await account.confirm();
      expect(result.headers.get('location')).toBe('/done');
      expect(await account.readUser()).toMatchObject({
        email: newEmail,
        emailVerified: verified,
      });
    },
  );

  it('rejects expired links without changing the address', async () => {
    const account = await setup(true);
    await account.requestChange();
    vi.setSystemTime(Date.now() + 11 * 60_000);
    const result = await account.confirm();
    expect(result.headers.get('location')).toContain('error=TOKEN_EXPIRED');
    expect(await account.readUser()).toMatchObject({ email });
  });

  it('requires a recent sign-in before sending a link', async () => {
    const account = await setup(false);
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await expect(account.requestChange()).rejects.toMatchObject({
      body: { code: 'SESSION_NOT_FRESH' },
    });
    expect(account.messages).toHaveLength(0);
    expect(await account.readUser()).toMatchObject({ email });
  });
});
