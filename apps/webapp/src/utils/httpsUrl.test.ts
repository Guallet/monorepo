import { describe, expect, it } from 'vitest';
import { isHttpsUrl } from './httpsUrl';

describe('isHttpsUrl', () => {
  it('accepts https URLs with a public host', () => {
    expect(isHttpsUrl('https://example.com/privacy')).toBe(true);
  });

  it.each([
    null,
    '',
    'example.com',
    'http://example.com',
    'javascript:alert(1)',
    'https://localhost:3000',
  ])('refuses %s', (value) => {
    expect(isHttpsUrl(value)).toBe(false);
  });
});
