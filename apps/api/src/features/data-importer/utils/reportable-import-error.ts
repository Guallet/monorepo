const PLAIN_WORD = /^\w{1,40}$/;

/**
 * The error of a failed import without its message, which can hold names,
 * amounts and other data of the imported file. Failed jobs are sent to Sentry;
 * the type, code and stack of the original still tell what went wrong.
 */
export const toReportableImportError = (
  error: unknown,
  format: string,
): Error => {
  const { name, message, code, stack } =
    error instanceof Error
      ? (error as Error & { code?: unknown })
      : ({} as Partial<Record<'name' | 'message' | 'code' | 'stack', string>>);
  const details = [name, code].filter(
    (detail) => typeof detail === 'string' && PLAIN_WORD.test(detail),
  );
  const reportable = new Error(
    [`${format.toUpperCase()} import failed`, ...details].join(': '),
  );

  // The stack starts with the message.
  const messageStart = message && stack ? stack.indexOf(message) : -1;
  if (message && stack && messageStart >= 0) {
    const frames = stack.slice(messageStart + message.length);
    reportable.stack = `${reportable.name}: ${reportable.message}${frames}`;
  }
  return reportable;
};
