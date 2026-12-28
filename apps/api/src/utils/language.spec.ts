import { parseAcceptLanguage } from './language';

describe('parseAcceptLanguage', () => {
  it.each([
    ['es', 'es'],
    ['es-MX,es;q=0.9,en;q=0.8', 'es'],
    ['en;q=0.5, ES-ar;q=0.8', 'es'],
    ['fr-FR,fr;q=0.9,en;q=0.8,es;q=0.7', 'en'],
    ['es;q=0,en;q=0.1', 'en'],
    ['fr', undefined],
    ['*', undefined],
    ['est', undefined],
    ['es;q=invalid', undefined],
    ['', undefined],
    [null, undefined],
  ])('reads %s as %s', (header, expected) => {
    expect(parseAcceptLanguage(header)).toBe(expected);
  });
});
