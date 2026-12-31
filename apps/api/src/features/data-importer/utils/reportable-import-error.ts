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

  const frames = getFrames(stack, name, message);
  if (frames) {
    reportable.stack = `${reportable.name}: ${reportable.message}${frames}`;
  }
  return reportable;
};

/**
 * The frames of a stack, only if it starts with exactly this name and message.
 * Both can change after the stack was made, and what is left of the old header
 * would then pass for frames. A class that sets its name in its constructor
 * has a stack that starts with `Error`.
 */
const getFrames = (
  stack?: string,
  name?: string,
  message?: string,
): string | undefined => {
  const header = [`${name}: ${message}`, `Error: ${message}`].find((start) =>
    stack?.startsWith(`${start}\n    at `),
  );
  return header === undefined ? undefined : stack?.slice(header.length);
};
