import { describe, expect, it } from 'vitest';
import { removeQueryStrings } from './sentryPrivacy';

describe('removeQueryStrings', () => {
  it('keeps only the path of the addresses', () => {
    expect(
      removeQueryStrings({
        category: 'xhr',
        data: {
          url: 'https://api.example.com/transactions?search=rent#x',
          status_code: 200,
        },
      }),
    ).toEqual({
      category: 'xhr',
      data: {
        url: 'https://api.example.com/transactions',
        status_code: 200,
      },
    });
  });

  it('leaves a breadcrumb without data as it is', () => {
    const breadcrumb = { category: 'touch', message: 'button' };

    expect(removeQueryStrings(breadcrumb)).toEqual(breadcrumb);
  });
});
