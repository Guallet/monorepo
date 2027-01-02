import { ApiError } from '@guallet/api-client';
import { describe, expect, it, vi } from 'vitest';
import {
  buildExportRequest,
  exportErrorMessage,
  snapshotExportSelection,
  submitExportRequest,
} from './exportRequest';

describe('mobile data export request', () => {
  it('omits optional filters when all accounts and dates are selected', () => {
    expect(
      buildExportRequest({ accountIds: [], dateRange: null, format: 'csv' }),
    ).toEqual({ format: 'csv' });
  });

  it('passes selected accounts, dates and format', () => {
    expect(
      buildExportRequest({
        accountIds: ['account-1', 'account-2'],
        dateRange: {
          startDate: new Date(2026, 8, 1),
          endDate: new Date(2026, 8, 30, 23, 59, 59, 999),
        },
        format: 'json',
      }),
    ).toEqual({
      accounts: ['account-1', 'account-2'],
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      format: 'json',
    });
  });

  it('sends local calendar dates regardless of the UTC offset', () => {
    // Local midnight in a positive-offset timezone is the previous UTC day.
    const startDate = new Date(2026, 8, 1, 0, 0, 0, 0);
    const endDate = new Date(2026, 8, 30, 0, 0, 0, 0);
    expect(
      buildExportRequest({
        accountIds: [],
        dateRange: { startDate, endDate },
        format: 'csv',
      }),
    ).toMatchObject({ startDate: '2026-09-01', endDate: '2026-09-30' });
  });

  it('rejects invalid dates before submitting', async () => {
    const exportData = vi.fn();
    const result = await submitExportRequest(exportData, {
      accountIds: [],
      dateRange: {
        startDate: new Date('2026-10-01'),
        endDate: new Date('2026-09-01'),
      },
      format: 'csv',
    });
    expect(result.status).toBe('failed');
    expect(exportData).not.toHaveBeenCalled();
  });

  it('confirms only an accepted API request', async () => {
    const exportData = vi.fn().mockResolvedValue({
      message: 'Export started. You will receive an email.',
    });
    const result = await submitExportRequest(exportData, {
      accountIds: [],
      dateRange: null,
      format: 'ofe',
    });
    expect(exportData).toHaveBeenCalledWith({ format: 'ofe' });
    expect(result).toEqual({ status: 'accepted' });
  });

  it('returns a retryable failure when the API rejects the request', async () => {
    const failure = new Error('Network unavailable');
    const result = await submitExportRequest(
      vi.fn().mockRejectedValue(failure),
      { accountIds: ['account-1'], dateRange: null, format: 'csv' },
    );
    expect(result).toEqual({ status: 'failed', error: failure });
  });

  it('keeps a submitted snapshot when the form selection later changes', () => {
    const accountIds = ['account-1'];
    const startDate = new Date('2026-09-01T00:00:00.000Z');
    const submitted = snapshotExportSelection({
      accountIds,
      dateRange: { startDate, endDate: new Date('2026-09-30T23:59:59.999Z') },
      format: 'csv',
    });

    accountIds.push('account-2');
    startDate.setUTCDate(2);

    expect(submitted.accountIds).toEqual(['account-1']);
    expect(submitted.dateRange?.startDate.toISOString()).toBe(
      '2026-09-01T00:00:00.000Z',
    );
    expect(submitted.format).toBe('csv');
  });

  it.each([
    [new ApiError('Too Many Requests', 429), /^Too many exports\. Wait/],
    [new Error('Network request failed'), /^Check your connection/],
  ])('explains %s', (error, message) => {
    expect(exportErrorMessage(error)).toMatch(message);
  });
});
