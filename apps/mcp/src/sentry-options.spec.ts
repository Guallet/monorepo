import { buildSentryOptions } from './sentry-options.ts';

describe('buildSentryOptions', () => {
  it.each([undefined, ''])('is off with the DSN %j', (dsn) => {
    expect(buildSentryOptions({ SENTRY_DSN: dsn }).enabled).toBe(false);
  });

  it('is on with a DSN, and sends trace headers only to the API', () => {
    const options = buildSentryOptions({
      SENTRY_DSN: 'https://key@sentry.test/1',
      GUALLET_API_URL: 'http://api.internal:5000',
    });

    expect(options.enabled).toBe(true);
    expect(options.tracePropagationTargets).toEqual([
      'http://api.internal:5000',
    ]);
  });
});
