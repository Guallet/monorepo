import { EventEmitter2 } from '@nestjs/event-emitter';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { createAuth } from './better-auth';

const acceptLanguage = 'es-ES,es;q=0.9';

const baseUrl = 'https://api.example.com';
const email = 'original@example.com';
const newEmail = 'new@example.com';

interface EmailEvent {
  to: string;
  url: string;
  userId: string;
  acceptLanguage: string;
}

async function setup(verified: boolean) {
  const eventEmitter = new EventEmitter2();
  const messages: EmailEvent[] = [];
  const resets: EmailEvent[] = [];
  eventEmitter.on('auth.email.password-reset', (reset: EmailEvent) => {
    resets.push(reset);
  });
  const notices: Partial<EmailEvent>[] = [];
  eventEmitter.on('auth.email.change-requested', (notice: EmailEvent) => {
    notices.push(notice);
  });
  eventEmitter.on('auth.email.verification', (message: EmailEvent) => {
    messages.push(message);
  });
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
  // Links issued in the second the password was set are refused.
  vi.setSystemTime(Date.now() + 1000);
  if (verified) await internalAdapter.updateUser(id, { emailVerified: true });

  const cookie = headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

  return {
    id,
    auth,
    messages,
    readSession: () => auth.api.getSession({ headers: { cookie } }),
    changePassword: () =>
      auth.api.changePassword({
        headers: { cookie },
        body: { currentPassword: 'test-password', newPassword: 'new-password' },
      }),
    resetPassword: async () => {
      await auth.api.requestPasswordReset({ body: { email } });
      const token = new URL(resets[0].url).pathname.split('/').pop();
      await auth.api.resetPassword({
        body: { token, newPassword: 'new-password' },
      });
    },
    notices,
    readUser: () => internalAdapter.findUserById(id),
    requestChange: (address = newEmail) =>
      auth.api.changeEmail({
        asResponse: false,
        request: new Request(baseUrl, {
          headers: { 'accept-language': acceptLanguage },
        }),
        headers: {
          'accept-language': acceptLanguage,
          cookie,
        },
        body: { newEmail: address, callbackURL: '/done' },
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
        {
          to: newEmail,
          userId: account.id,
          url: expect.stringContaining('/auth/verify-email?'),
          acceptLanguage,
        },
      ]);
      expect(await account.readUser()).toMatchObject({
        email,
        emailVerified: verified,
      });
      expect(account.notices).toEqual([
        { to: email, userId: account.id, acceptLanguage },
      ]);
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

  it('cancels a pending change and signs out when the password is reset', async () => {
    const account = await setup(true);
    await account.requestChange();
    expect(await account.readSession()).not.toBeNull();

    await account.resetPassword();

    expect(await account.readSession()).toBeNull();
    const result = await account.confirm();
    expect(result.headers.get('location')).toBe('/done?error=INVALID_TOKEN');
    expect(await account.readUser()).toMatchObject({ email });
  });

  it('cancels a pending change when the password is changed', async () => {
    const account = await setup(true);
    await account.requestChange();
    await account.changePassword();
    const result = await account.confirm();
    expect(result.headers.get('location')).toBe('/done?error=INVALID_TOKEN');
    expect(await account.readUser()).toMatchObject({ email });
  });

  it('accepts a change requested after the password is changed', async () => {
    const account = await setup(true);
    await account.changePassword();
    vi.setSystemTime(Date.now() + 1000);
    await account.requestChange();
    const result = await account.confirm();
    expect(result.headers.get('location')).toBe('/done');
    expect(await account.readUser()).toMatchObject({ email: newEmail });
  });

  it('does not redirect a cancelled link to an untrusted address', async () => {
    const account = await setup(true);
    // Better Auth skips this check in tests.
    (await account.auth.$context).skipOriginCheck = false;
    await account.requestChange();
    await account.resetPassword();
    const url = new URL(account.messages[0].url);
    url.searchParams.set('callbackURL', 'https://evil.example');
    const result = await account.auth.handler(new Request(url));
    expect(result.status).toBe(403);
  });

  it('requires a recent sign-in before sending a link', async () => {
    const account = await setup(false);
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await expect(account.requestChange()).rejects.toMatchObject({
      body: { code: 'SESSION_NOT_FRESH' },
    });
    expect(account.messages).toHaveLength(0);
    expect(account.notices).toHaveLength(0);
    expect(await account.readUser()).toMatchObject({ email });
  });

  it('answers the same for an address in use, without sending a link', async () => {
    const account = await setup(true);
    await account.auth.api.signUpEmail({
      body: { name: 'Other', email: newEmail, password: 'test-password' },
    });
    expect(await account.requestChange()).toEqual({ status: true });
    expect(account.messages).toHaveLength(0);
    expect(account.notices).toEqual([
      { to: email, userId: account.id, acceptLanguage },
    ]);
  });

  it('sends no notice when the request is rejected', async () => {
    const account = await setup(true);
    await expect(account.requestChange(email)).rejects.toThrow(
      'Email is the same',
    );
    expect(account.notices).toHaveLength(0);
  });

  it('sends no verification emails without a session', async () => {
    const account = await setup(false);
    const response = await account.auth.handler(
      new Request(`${baseUrl}/auth/send-verification-email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: baseUrl },
        body: JSON.stringify({ email }),
      }),
    );
    expect(response.status).toBe(404);
    expect(account.messages).toHaveLength(0);
  });
});
