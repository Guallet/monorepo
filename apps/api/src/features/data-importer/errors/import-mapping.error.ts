/**
 * A failed account or category mapping. The names of the mappings are the
 * user's own data, so they are only in `userMessage`, which is shown to the
 * user. The `message` is logged and sent to Sentry.
 */
export class ImportMappingError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
  ) {
    super(message);
    this.name = 'ImportMappingError';
  }
}
