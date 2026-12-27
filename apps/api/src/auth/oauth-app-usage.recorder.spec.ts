import type { Repository } from 'typeorm';
import type { OAuthAppUsage } from './entities/oauth-app-usage.entity';
import {
  APP_USAGE_WRITE_INTERVAL_MS,
  OAuthAppUsageRecorder,
} from './oauth-app-usage.recorder';

const USE = {
  consentId: 'consent-1',
  userId: 'user-1',
  clientId: 'client-1',
};

describe('OAuthAppUsageRecorder', () => {
  let upsert: ReturnType<typeof vi.fn>;
  let recorder: OAuthAppUsageRecorder;

  beforeEach(() => {
    upsert = vi.fn(async () => undefined);
    recorder = new OAuthAppUsageRecorder({
      upsert,
    } as unknown as Repository<OAuthAppUsage>);
  });

  it('records the first use of an app', () => {
    recorder.record(USE, 1_000);

    expect(upsert).toHaveBeenCalledExactlyOnceWith(
      { userId: 'user-1', clientId: 'client-1', lastUsedAt: new Date(1_000) },
      ['userId', 'clientId'],
    );
  });

  it('writes at most once per interval for the same consent', () => {
    recorder.record(USE, 0);
    recorder.record(USE, APP_USAGE_WRITE_INTERVAL_MS - 1);
    expect(upsert).toHaveBeenCalledTimes(1);

    recorder.record(USE, APP_USAGE_WRITE_INTERVAL_MS);
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it('writes the first use after the user connected the app again', () => {
    recorder.record(USE, 0);
    recorder.record({ ...USE, consentId: 'consent-2' }, 1_000);

    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it('tries again on the next request when a write fails', async () => {
    upsert.mockRejectedValueOnce(new Error('database down'));

    recorder.record(USE, 0);
    // Let the rejection handler run.
    await new Promise((resolve) => setImmediate(resolve));

    recorder.record(USE, 1_000);
    expect(upsert).toHaveBeenCalledTimes(2);
  });
});
