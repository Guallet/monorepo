import * as Sentry from '@sentry/nestjs';
import type { ErrorEvent } from '@sentry/nestjs';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { buildSentryOptions } from 'src/sentry-options';
import { createAuth } from './better-auth';

const baseUrl = 'https://api.example.com';

describe('onAuthApiError', () => {
  const events: ErrorEvent[] = [];
  const log = vi.fn();

  const signIn = (database: Record<string, never[]>) => {
    const { options } = createAuth({
      authConfig: {
        baseUrl,
        allowedOrigins: [baseUrl],
        secret: 'test-only-secret-for-auth-api-error-tests',
      },
      databaseConfig: {
        host: 'localhost',
        port: 5432,
        username: '',
        password: '',
        database: '',
        ssl: false,
      },
    });
    const auth = betterAuth({
      ...options,
      database: memoryAdapter(database),
      logger: { log },
    });
    return auth.handler(
      new Request(`${baseUrl}/auth/sign-in/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: baseUrl },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'wrong-password',
        }),
      }),
    );
  };

  beforeAll(() => {
    Sentry.init({
      ...buildSentryOptions({ SENTRY_DSN: 'https://key@sentry.test/1' }),
      beforeSend: (event) => {
        events.push(event);
        return null;
      },
    });
  });

  beforeEach(() => {
    events.length = 0;
    log.mockClear();
  });

  afterAll(async () => {
    await Sentry.close();
  });

  it('logs and reports a failure once', async () => {
    // Without its tables, every query fails.
    const response = await signIn({});
    await Sentry.flush();

    expect(response.status).toBe(500);
    expect(events).toHaveLength(1);
    expect(JSON.stringify(events)).not.toContain('user@example.com');
    expect(log).toHaveBeenCalledWith(
      'error',
      'Auth request failed',
      expect.any(Error),
    );
  });

  it('does not report a wrong password', async () => {
    const response = await signIn({
      users: [],
      auth_accounts: [],
      session: [],
      verification: [],
    });
    await Sentry.flush();

    expect(response.status).toBe(401);
    expect(events).toEqual([]);
  });
});
