import * as Sentry from '@sentry/nestjs';
import { resolve } from 'node:path';
import { buildSentryOptions, markAppFrame } from './sentry-options';

describe('buildSentryOptions', () => {
  it.each([undefined, ''])('is off with the DSN %j', (dsn) => {
    expect(buildSentryOptions({ SENTRY_DSN: dsn }).enabled).toBe(false);
  });

  it('is on with a DSN', () => {
    const dsn = 'https://key@sentry.test/1';

    expect(buildSentryOptions({ SENTRY_DSN: dsn })).toMatchObject({
      dsn,
      enabled: true,
    });
  });

  it.each([
    [{}, 'development'],
    [{ ENVIRONMENT: 'production' }, 'production'],
    [{ ENVIRONMENT: 'production', SENTRY_ENVIRONMENT: 'staging' }, 'staging'],
  ])('takes the environment from %j', (environment, expected) => {
    expect(buildSentryOptions(environment).environment).toBe(expected);
  });

  it.each([undefined, ''])('traces nothing with the rate %j', (rate) => {
    const options = buildSentryOptions({ SENTRY_TRACES_SAMPLE_RATE: rate });

    expect(options.tracesSampler).toBeUndefined();
  });

  describe('with a trace sample rate', () => {
    afterEach(() => Sentry.close());

    it.each([
      ['0', '1', false],
      ['1', '0', true],
    ])(
      'rate %s wins over the decision %s of the caller',
      (rate, decision, sampled) => {
        Sentry.init(
          buildSentryOptions({
            SENTRY_DSN: 'https://key@sentry.test/1',
            SENTRY_TRACES_SAMPLE_RATE: rate,
          }),
        );

        const isSampled = Sentry.continueTrace(
          {
            sentryTrace: `${'a'.repeat(32)}-${'b'.repeat(16)}-${decision}`,
            baggage: undefined,
          },
          () =>
            Sentry.startSpan(
              { name: 'request' },
              (span) => span.spanContext().traceFlags === 1,
            ),
        );

        expect(isSampled).toBe(sampled);
      },
    );
  });
});

describe('markAppFrame', () => {
  const appFolder = resolve(__dirname, '..');

  it.each([
    [`${appFolder}/src/main.ts`, true],
    [`${appFolder}/node_modules/typeorm/index.js`, false],
    // A library file renamed by its source map.
    [resolve(appFolder, '../../src/driver/PostgresQueryRunner.ts'), false],
    ['node:internal/process/task_queues', false],
    [undefined, false],
  ])('marks %s as app code: %s', (filename, isApp) => {
    expect(markAppFrame({ filename }).in_app).toBe(isApp);
  });
});
