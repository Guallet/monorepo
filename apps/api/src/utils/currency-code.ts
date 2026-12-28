import { Transform } from 'class-transformer';
import type { ValueTransformer } from 'typeorm';

/** Upper-cases a currency code or a list of them; returns the rest as it is. */
function upperCaseCodes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(upperCaseCodes);
  return typeof value === 'string' ? value.toUpperCase() : value;
}

/**
 * For columns that hold currency codes: always saves them in upper case,
 * whether they come from a request, an import or a bank provider.
 */
export const currencyCodeTransformer: ValueTransformer = {
  to: upperCaseCodes,
  from: (value: unknown) => value,
};

/**
 * For currency codes in request bodies. The column would save them in upper
 * case anyway; this makes the response to the request match what was saved.
 */
export const UpperCaseCurrency = () =>
  Transform(({ value }: { value: unknown }) => upperCaseCodes(value));
