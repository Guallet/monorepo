import { describe, expect, it, vi } from 'vitest';
import { captureLogs } from '../../../../test/capture-logs';
import { OfeImportEngine } from './ofe-import.engine';

/** Imports one transaction per amount, for a user whose default is EUR. */
async function importAmounts(
  amounts: string[],
  accounts: { id: string; name: string; currency: string }[] = [],
) {
  const save = vi.fn();
  const create = vi.fn().mockResolvedValue({ id: 'new-account' });
  const engine = new OfeImportEngine(
    {
      transaction: (work: (manager: object) => unknown) =>
        work({ getRepository: () => ({ save }) }),
    } as never,
    {
      findAllUserAccounts: vi.fn().mockResolvedValue(accounts),
      create,
    } as never,
    {
      findUserData: vi.fn().mockResolvedValue({ default_currency: 'EUR' }),
    } as never,
  );
  const result = await engine.execute('user-1', {
    ofeContent: [
      '<ACCTID>123',
      ...amounts.map(
        (amount) =>
          `<STMTTRN><DTPOSTED>20260101<TRNAMT>${amount}\n<NAME>Shop\n</STMTTRN>`,
      ),
    ].join('\n'),
  } as never);
  return { create, result, save };
}

describe('OfeImportEngine', () => {
  it('saves only finite amounts valid for the currency', async () => {
    const { create, result, save } = await importAmounts([
      '-12.50',
      '12,5',
      'Infinity',
      '0x10',
      '1,234.56',
    ]);

    expect(result).toEqual({ processed: 2, failed: 3 });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        dto: expect.objectContaining({ currency: 'EUR' }),
      }),
    );
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ amount: -12.5, currency: 'EUR' }),
      expect.objectContaining({ amount: 12.5, currency: 'EUR' }),
    ]);
  });

  it.each([
    ['KWD', [12.345, 12.34, 12]],
    ['JPY', [12]],
  ])(
    'uses the currency of an existing %s account, not the default',
    async (currency, expected) => {
      const { create, result, save } = await importAmounts(
        ['12.345', '12.34', '12'],
        [{ id: 'account-1', name: 'OFE 123', currency }],
      );

      expect(create).not.toHaveBeenCalled();
      expect(result).toEqual({
        processed: expected.length,
        failed: 3 - expected.length,
      });
      expect(save).toHaveBeenCalledWith(
        expected.map((amount) =>
          expect.objectContaining({ accountId: 'account-1', amount, currency }),
        ),
      );
    },
  );

  it('does not log uploaded values', async () => {
    const logged = captureLogs();

    await importAmounts(['SECRET-amount']);

    expect(logged()).toContain('Rejected 1 rows: invalid_amount=1');
    expect(logged()).not.toContain('SECRET');
  });
});
