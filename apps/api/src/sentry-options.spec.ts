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

  it.each([
    [undefined, undefined],
    ['', undefined],
    ['0', 0],
    ['0.2', 0.2],
  ])('turns the trace sample rate %j into %j', (rate, expected) => {
    const options = buildSentryOptions({ SENTRY_TRACES_SAMPLE_RATE: rate });

    expect(options.tracesSampleRate).toBe(expected);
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
