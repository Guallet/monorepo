import { describe, expect, it } from 'vitest';
import { getTraceTargets } from './sentryTraceTargets';

const matches = (apiUrl: string, url: string) =>
  getTraceTargets(apiUrl).some((target) => target.test(url));

describe('getTraceTargets', () => {
  it.each([
    ['https://api.example.com', 'https://api.example.com/accounts?page=1'],
    ['https://api.example.com/', 'https://api.example.com/accounts'],
    ['https://api.example.com', 'https://api.example.com'],
    ['https://example.com/api', 'https://example.com/api/accounts'],
    ['http://localhost:5000', 'http://localhost:5000/accounts'],
    ['https://API.example.com:443', 'https://api.example.com/accounts'],
  ])('with the API at %s includes %s', (apiUrl, url) => {
    expect(matches(apiUrl, url)).toBe(true);
  });

  it.each([
    ['https://api.example.com', 'https://api.example.com.other.test/'],
    ['https://api.example.com', 'https://apiXexample.com/accounts'],
    ['https://api.example.com', 'https://api.example.com:8443/accounts'],
    ['https://api.example.com', 'https://api.example.com@other.test/'],
    [
      'https://api.example.com',
      'https://other.test/?next=https://api.example.com/accounts',
    ],
    ['https://example.com/api', 'https://example.com/apiary'],
    ['http://localhost:5000', 'http://localhost:50001/accounts'],
  ])('with the API at %s leaves out %s', (apiUrl, url) => {
    expect(matches(apiUrl, url)).toBe(false);
  });

  it.each([undefined, '', 'https://'])(
    'is empty for the address %j',
    (apiUrl) => {
      expect(getTraceTargets(apiUrl)).toEqual([]);
    },
  );
});
