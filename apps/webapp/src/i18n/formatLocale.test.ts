import { describe, expect, it } from 'vitest';
import { getFormatLocale } from './formatLocale';

describe('getFormatLocale', () => {
  it.each([
    ['en', 'en-GB', 'en-GB'],
    ['es', 'es-MX', 'es-MX'],
    ['es', 'en-GB', 'es'],
    ['en', 'es-ES', 'en'],
    ['es-ES', 'fr', 'es-ES'],
  ])('app in %s on a %s browser uses %s', (language, browser, expected) => {
    expect(getFormatLocale(language, browser)).toBe(expected);
  });
});
