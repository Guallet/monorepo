import { describe, expect, it, vi } from 'vitest';
import { OfeImportEngine } from './ofe-import.engine';

describe('OfeImportEngine', () => {
  it('saves only finite amounts valid for the currency', async () => {
    const save = vi.fn();
    const engine = new OfeImportEngine(
      { getRepository: () => ({ save }) } as never,
      {
        findAllUserAccounts: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'account-1' }),
      } as never,
      {
        findUserData: vi.fn().mockResolvedValue({ default_currency: 'EUR' }),
      } as never,
    );

    const result = await engine.execute('user-1', {
      ofeContent: ['-12.50', '12,5', 'Infinity', '0x10', '1,234.56']
        .map(
          (amount) =>
            `<STMTTRN><DTPOSTED>20260101<TRNAMT>${amount}\n<NAME>Shop\n</STMTTRN>`,
        )
        .join('\n'),
    } as never);

    expect(result).toEqual({ processed: 2, failed: 3 });
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ amount: -12.5, currency: 'EUR' }),
      expect.objectContaining({ amount: 12.5, currency: 'EUR' }),
    ]);
  });
});
