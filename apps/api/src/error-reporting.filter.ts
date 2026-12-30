import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { SentryGlobalFilter } from '@sentry/nestjs/setup';
import { ExpectedUnavailableException } from './utils/expected-unavailable.exception';

/**
 * Reports errors to Sentry and answers as Nest does. Sentry's own filter skips
 * every `HttpException`, but the API also throws those for its own failures and
 * for those of banks and AI providers (5xx). An `ExpectedUnavailableException`
 * is not a failure.
 */
@Catch()
export class ErrorReportingFilter extends SentryGlobalFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (
      exception instanceof HttpException &&
      exception.getStatus() >= 500 &&
      !(exception instanceof ExpectedUnavailableException)
    ) {
      Sentry.captureException(exception);
    }
    super.catch(exception, host);
  }
}
