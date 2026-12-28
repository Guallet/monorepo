import { describe, expect, it, vi } from 'vitest';
import { JsonImportEngine } from './json-import.engine';

describe('JsonImportEngine', () => {
  it('saves currency codes in upper case, or the default without one', async () => {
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
});
