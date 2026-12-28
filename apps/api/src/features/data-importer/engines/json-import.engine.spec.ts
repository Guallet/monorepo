import { describe, expect, it, vi } from 'vitest';
import { JsonImportEngine } from './json-import.engine';

describe('JsonImportEngine', () => {
  function setup() {
    const save = vi.fn();
    const engine = new JsonImportEngine(
      { getRepository: () => ({ save }) } as never,
      {
        findAllUserAccounts: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'account-1' }),
      } as never,
      {
        findUserData: vi.fn().mockResolvedValue({ default_currency: 'EUR' }),
      } as never,
    );
    return { engine, save };
  }

  it('saves currency codes in upper case, or the default without one', async () => {
    const { engine, save } = setup();

    const result = await engine.execute('user-1', {
      jsonContent: JSON.stringify([
        { date: '2026-01-01', amount: 1, currency: 'gbp' },
        { date: '2026-01-01', amount: 2 },
      ]),
    } as never);

    expect(result).toEqual({ processed: 2, failed: 0 });
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ amount: 1, currency: 'GBP' }),
      expect.objectContaining({ amount: 2, currency: 'EUR' }),
    ]);
  });

  it('rejects amounts that are ambiguous or not valid for the currency', async () => {
    const { engine, save } = setup();
    const date = '2026-01-01';

    const result = await engine.execute('user-1', {
      jsonContent: `[${[
        '1e999',
        '"0x10"',
        '"12abc"',
        '"1,234"',
        '1.234',
        '"-1.234,5"',
      ]
        .map((amount) => `{"date":"${date}","amount":${amount}}`)
        .join()},{"date":"${date}","amount":1,"currency":"ABC"}]`,
    } as never);

    expect(result).toEqual({ processed: 1, failed: 6 });
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ amount: -1234.5 }),
    ]);
  });
});
