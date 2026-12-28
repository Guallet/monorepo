import { describe, expect, it } from 'vitest';
import { toSupportedLanguage } from './user.models';

describe('toSupportedLanguage', () => {
  it.each([
    ['es', 'es'],
    ['es-MX', 'es'],
    ['EN-gb', 'en'],
    ['fr-FR', undefined],
    ['', undefined],
    [null, undefined],
  ])('maps %s to %s', (tag, expected) => {
    expect(toSupportedLanguage(tag)).toBe(expected);
  });
});
