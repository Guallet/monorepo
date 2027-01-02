import { QueryFailedError, TypeORMError } from 'typeorm';

/**
 * What the user reads about a failed import. Errors of the database and of
 * connections describe our tables and servers, not the file.
 */
export const getImportErrorMessage = (error: unknown): string => {
  if (error instanceof QueryFailedError) {
    const { code } = error.driverError as { code?: unknown };
    // The data exceptions of PostgreSQL, which trying again doesn't solve.
    if (typeof code === 'string' && code.startsWith('22')) {
      return 'The file has a value that cannot be saved, so nothing was imported. Please check the file.';
    }
  }
  const isInternal =
    error instanceof TypeORMError ||
    (error instanceof Error && 'code' in error);
  if (isInternal) {
    return 'We could not save your data, so nothing was imported. Please try again later.';
  }
  return error instanceof Error ? error.message : String(error);
};
