import { describe, expect, it } from 'vitest';
import { cleanBreadcrumb } from './sentryPrivacy';

describe('cleanBreadcrumb', () => {
  it('keeps only the path of the addresses', () => {
    expect(
      cleanBreadcrumb({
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

    expect(cleanBreadcrumb(breadcrumb)).toEqual(breadcrumb);
  });

  it('drops what was logged to the console', () => {
    expect(
      cleanBreadcrumb({
        category: 'console',
        message: 'Route validation successful: /login?token=secret',
        data: { arguments: ['/login?token=secret'], logger: 'console' },
      }),
    ).toBeNull();
  });
});
