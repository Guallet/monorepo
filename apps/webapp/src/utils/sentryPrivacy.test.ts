import { describe, expect, it } from 'vitest';
import { removeQueryStrings } from './sentryPrivacy';

describe('removeQueryStrings', () => {
  it('keeps only the path of the addresses', () => {
    expect(
      removeQueryStrings({
        category: 'navigation',
        data: {
          from: '/login/reset-password?token=secret',
          to: '/login#secret',
          url: 'https://api.example.com/transactions?search=rent',
          status_code: 200,
        },
      }),
    ).toEqual({
      category: 'navigation',
      data: {
        from: '/login/reset-password',
        to: '/login',
        url: 'https://api.example.com/transactions',
        status_code: 200,
      },
    });
  });

  it('leaves a breadcrumb without data as it is', () => {
    const breadcrumb = { category: 'ui.click', message: 'button' };

    expect(removeQueryStrings(breadcrumb)).toEqual(breadcrumb);
  });
});
