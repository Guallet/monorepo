import type { AccountDto, CategoryDto } from '@guallet/api-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyFilters, parseDateRange } from './transactionsSearch';

const search = {
  page: 4,
  pageSize: 50,
  accounts: ['old-account'],
  categories: ['old-category'],
  dateRange: { startDate: '2026-11-01', endDate: '2026-11-30' },
};

describe('applyFilters', () => {
  it('replaces the filters and goes back to the first page', () => {
    expect(
      applyFilters(search, {
        selectedAccounts: [{ id: 'account' } as AccountDto],
        selectedCategories: [{ id: 'category' } as CategoryDto],
        dateRange: {
          startDate: new Date(2026, 11, 1),
          endDate: new Date(2026, 11, 5, 23, 59),
        },
      }),
    ).toEqual({
      page: 1,
      pageSize: 50,
      accounts: ['account'],
      categories: ['category'],
      dateRange: { startDate: '2026-12-01', endDate: '2026-12-05' },
    });
  });

  it('removes the filters that were cleared, the dates included', () => {
    expect(
      applyFilters(search, { selectedAccounts: [], dateRange: null }),
    ).toEqual({ page: 1, pageSize: 50 });
  });
});

describe('the date range in the URL', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['America/New_York', 'UTC', 'Europe/Madrid'])(
    'keeps its days in %s',
    (timeZone) => {
      vi.stubEnv('TZ', timeZone);
      const { dateRange } = search;

      const parsed = parseDateRange(dateRange);

      expect(parsed?.startDate).toEqual(new Date(2026, 10, 1));
      expect(applyFilters(search, { dateRange: parsed }).dateRange).toEqual(
        dateRange,
      );
    },
  );
});
