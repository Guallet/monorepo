/** An amount written as a JSON number, with the digits of the document. */
export class JsonNumber {
  constructor(readonly source: string) {}
}

type SourceReviver = (
  key: string,
  value: unknown,
  context: { source?: string },
) => unknown;

/**
 * Parses JSON keeping numeric `amount` values as they were written, because
 * JSON.parse rounds them: 90071992547409.93 is read as 90071992547409.94, and
 * 1e-999 as 0.
 */
export function parseJsonKeepingAmounts(content: string): unknown {
  const reviver: SourceReviver = (key, value, { source }) =>
    key === 'amount' && typeof value === 'number'
      ? new JsonNumber(source ?? '')
      : value;
  // TypeScript's types don't have the third argument of the reviver yet.
  return JSON.parse(
    content,
    reviver as (key: string, value: unknown) => unknown,
  );
}
