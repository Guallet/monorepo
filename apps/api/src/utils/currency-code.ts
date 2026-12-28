import { Transform } from 'class-transformer';
import type { ValueTransformer } from 'typeorm';

/** Upper-cases a currency code or a list of them; returns the rest as it is. */
function upperCaseCodes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(upperCaseCodes);
  return typeof value === 'string' ? value.toUpperCase() : value;
}

/**
 * For the currency of an account, which bank syncs write as well as requests:
 * always saves the code in upper case.
 */
export const currencyCodeTransformer: ValueTransformer = {
  to: upperCaseCodes,
  from: (value: unknown) => value,
};

/**
 * For currency codes in request bodies. Except for accounts, the columns are
 * plain strings and rely on this. Bank syncs and imports convert the codes of
 * their transactions themselves.
 */
export const UpperCaseCurrency = () =>
  Transform(({ value }: { value: unknown }) => upperCaseCodes(value));
