import { Transform } from 'class-transformer';

/** Upper-cases a currency code or a list of them; returns the rest as it is. */
function upperCaseCodes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(upperCaseCodes);
  return typeof value === 'string' ? value.toUpperCase() : value;
}

/**
 * For currency codes in request bodies. The columns are plain strings, so bank
 * syncs and imports convert the codes they save themselves.
 */
export const UpperCaseCurrency = () =>
  Transform(({ value }: { value: unknown }) => upperCaseCodes(value));
