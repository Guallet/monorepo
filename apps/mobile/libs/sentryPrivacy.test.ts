import { describe, expect, it } from 'vitest';
import { cleanReport, removeQueryStrings } from './sentryPrivacy';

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

describe('cleanReport', () => {
  const url = 'https://api.test/transactions';
  const data = {
    url: `${url}?search=rent`,
    'http.url': `${url}?search=rent`,
    'url.full': `${url}?search=rent#x`,
    'http.query': '?search=rent',
    'http.method': 'GET',
  };
  const clean = {
    url,
    'http.url': url,
    'url.full': url,
    'http.method': 'GET',
  };
  const ids = { span_id: 'a', trace_id: 'b' };

  it('cleans the breadcrumbs, the spans and the trace', () => {
    expect(
      cleanReport({
        breadcrumbs: [{ category: 'http', data }],
        spans: [{ ...ids, start_timestamp: 1, data }],
        contexts: { app: { app_name: 'Guallet' }, trace: { ...ids, data } },
      }),
    ).toEqual({
      breadcrumbs: [{ category: 'http', data: clean }],
      spans: [{ ...ids, start_timestamp: 1, data: clean }],
      contexts: {
        app: { app_name: 'Guallet' },
        trace: { ...ids, data: clean },
      },
    });
  });

  it('leaves a report without any of them as it is', () => {
    expect(cleanReport({ message: 'failed' })).toEqual({ message: 'failed' });
  });
});
