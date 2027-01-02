import { describe, expect, it, vi } from 'vitest';
import { captureLogs } from '../../../../test/capture-logs';
import { JsonImportEngine } from './json-import.engine';

describe('JsonImportEngine', () => {
  function setup(accounts: object[] = []) {
    const save = vi.fn();
    const engine = new JsonImportEngine(
      {
        transaction: (work: (manager: object) => unknown) =>
          work({ getRepository: () => ({ save }) }),
      } as never,
      {
        findAllUserAccounts: vi.fn().mockResolvedValue(accounts),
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

  it.each(['90071992547409.93', '1e-999', '1e2', '1E2', '1.0e0'])(
    'rejects the number %s instead of saving a rounded or exponent amount',
    async (amount) => {
      const { engine, save } = setup();

      const result = await engine.execute('user-1', {
        jsonContent: `[{"date":"2026-01-01","amount":${amount}}]`,
      } as never);

      expect(result).toEqual({ processed: 0, failed: 1 });
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('reads numbers with a point whatever the format of the text', async () => {
    const { engine, save } = setup();

    await engine.execute('user-1', {
      amountFormat: '1.234,56',
      jsonContent:
        '[{"date":"2026-01-01","amount":-12.50},{"date":"2026-01-01","amount":"1.234,5"}]',
    } as never);

    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ amount: -12.5 }),
      expect.objectContaining({ amount: 1234.5 }),
    ]);
  });

  it('uses the currency of an existing account for rows without one', async () => {
    const { engine, save } = setup([
      { id: 'account-1', name: 'JSON Imported Account', currency: 'KWD' },
    ]);

    await engine.execute('user-1', {
      jsonContent: '[{"date":"2026-01-01","amount":12.345}]',
    } as never);

    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ amount: 12.345, currency: 'KWD' }),
    ]);
  });

  it('does not log uploaded values', async () => {
    const { engine } = setup();
    const logged = captureLogs();

    await engine.execute('user-1', {
      jsonContent: JSON.stringify([
        { date: 'SECRET-date', amount: 1 },
        { date: '2026-01-01', amount: 'SECRET-amount' },
        { date: '2026-01-01', amount: 1, currency: 'SECRET-currency' },
      ]),
    } as never);

    expect(logged()).toContain(
      'Rejected 3 rows: invalid_date=1, invalid_amount=1, invalid_currency=1',
    );
    expect(logged()).not.toContain('SECRET');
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
