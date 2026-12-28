import type { Currency } from '@guallet/money';

/**
 * The currency's name in the app's language. `Currency` only has the English
 * one, which stays as it is for English and for codes the browser cannot name.
 */
export function getCurrencyName(
  currency: Pick<Currency, 'code' | 'name'>,
  language: string,
): string {
  if (language.split('-')[0] === 'en') return currency.name;
  const name = new Intl.DisplayNames([language], {
    type: 'currency',
    fallback: 'none',
  }).of(currency.code);
  return name
    ? name.charAt(0).toLocaleUpperCase(language) + name.slice(1)
    : currency.name;
}
