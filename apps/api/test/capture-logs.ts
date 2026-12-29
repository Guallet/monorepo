import { Logger } from '@nestjs/common';
import { inspect } from 'node:util';
import { vi } from 'vitest';

/** Silences the logger. Returns all the arguments it gets, as text. */
export function captureLogs(): () => string {
  const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
    (level) =>
      vi.spyOn(Logger.prototype, level).mockImplementation(() => undefined),
  );
  return () =>
    inspect(
      spies.flatMap((spy) => spy.mock.calls),
      { depth: null },
    );
}
