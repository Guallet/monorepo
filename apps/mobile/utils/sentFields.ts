/**
 * A save whose answer never arrived may still have been stored. The next try
 * therefore also sends what that one sent, with the current values, even if
 * the user has put the old value back.
 */
export function withSentFields<T extends object>(
  changes: Partial<T>,
  current: T,
  sentFields: ReadonlyArray<keyof T>,
): Partial<T> {
  const request = { ...changes };
  for (const field of sentFields) request[field] = current[field];
  return request;
}
