import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { GualletApiClient } from './guallet-api.ts';

const MARKER = 'secret-marker';

const getError = async (
  options: Partial<ConstructorParameters<typeof GualletApiClient>[0]>,
): Promise<unknown> => {
  const client = new GualletApiClient({
    apiUrl: 'http://127.0.0.1:1',
    internalApiKey: MARKER,
    accessToken: 'token',
    timeoutMs: 1000,
    ...options,
  });
  return client.get('profile').then(
    () => undefined,
    (error: unknown) => error,
  );
};

describe('GualletApiClient', () => {
  it('keeps an invalid internal key out of the error', async () => {
    const error = await getError({ internalApiKey: `${MARKER}\nrest` });

    expect(error).toEqual(
      new Error('No response from the API for profile (TypeError)'),
    );
    expect(inspect(error, { showHidden: true })).not.toContain(MARKER);
  });

  it('names the network error when the API is unreachable', async () => {
    const error = await getError({
      fetch: () =>
        Promise.reject(
          new TypeError('fetch failed', {
            cause: Object.assign(new Error(MARKER), { code: 'ECONNREFUSED' }),
          }),
        ),
    });

    expect(error).toEqual(
      new Error('No response from the API for profile (ECONNREFUSED)'),
    );
  });

  it('names a timeout', async () => {
    const error = await getError({
      timeoutMs: 1,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(init.signal?.reason as Error),
          );
        }),
    });

    expect(error).toEqual(
      new Error('No response from the API for profile (TimeoutError)'),
    );
  });
});
