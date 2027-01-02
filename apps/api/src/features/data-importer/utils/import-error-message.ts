import { TypeORMError } from 'typeorm';

/**
 * What the user reads about a failed import. Errors of the database and of
 * connections describe our tables and servers, not the file.
 */
export const getImportErrorMessage = (error: unknown): string => {
  const isInternal =
    error instanceof TypeORMError ||
    (error instanceof Error && 'code' in error);
  if (isInternal) {
    return 'We could not save your data, so nothing was imported. Please try again later.';
  }
  return error instanceof Error ? error.message : String(error);
};
