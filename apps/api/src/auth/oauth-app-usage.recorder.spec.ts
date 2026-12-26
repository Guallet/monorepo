import type { DataSource } from 'typeorm';
import {
  APP_USAGE_WRITE_INTERVAL_MS,
  OAuthAppUsageRecorder,
} from './oauth-app-usage.recorder';

describe('OAuthAppUsageRecorder', () => {
  let query: ReturnType<typeof vi.fn>;
  let recorder: OAuthAppUsageRecorder;

  beforeEach(() => {
    query = vi.fn(async () => []);
    recorder = new OAuthAppUsageRecorder({
      query,
    } as unknown as DataSource);
  });

  it('records the first use of an app', () => {
    recorder.record('user-1', 'client-1', 0);

    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('INSERT INTO "oauth_app_usage"');
    expect(sql).toContain('ON CONFLICT ("user_id", "client_id") DO UPDATE');
    expect(params).toEqual([
      'user-1',
      'client-1',
      `${APP_USAGE_WRITE_INTERVAL_MS} milliseconds`,
    ]);
  });

  it('writes at most once per interval for the same app and user', () => {
    recorder.record('user-1', 'client-1', 0);
    recorder.record('user-1', 'client-1', 1_000);
    recorder.record('user-1', 'client-1', APP_USAGE_WRITE_INTERVAL_MS - 1);

    expect(query).toHaveBeenCalledTimes(1);

    recorder.record('user-1', 'client-1', APP_USAGE_WRITE_INTERVAL_MS);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('tracks each app and user separately', () => {
    recorder.record('user-1', 'client-1', 0);
    recorder.record('user-2', 'client-1', 0);
    recorder.record('user-1', 'client-2', 0);

    expect(query).toHaveBeenCalledTimes(3);
  });

  it('tries again on the next request when a write fails', async () => {
    query.mockRejectedValueOnce(new Error('database down'));

    recorder.record('user-1', 'client-1', 0);
    await vi.waitFor(() => expect(query).toHaveBeenCalledTimes(1));
    // Let the rejection handler run.
    await new Promise((resolve) => setImmediate(resolve));

    recorder.record('user-1', 'client-1', 1_000);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('never throws to the caller', () => {
    query.mockImplementation(() => Promise.reject(new Error('boom')));

    expect(() => recorder.record('user-1', 'client-1', 0)).not.toThrow();
  });
});
