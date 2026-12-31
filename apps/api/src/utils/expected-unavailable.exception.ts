import { ServiceUnavailableException } from '@nestjs/common';

/**
 * A 503 that is an answer and not a failure of the API, such as for a feature
 * that is turned off. `ErrorReportingFilter` doesn't report it.
 */
export class ExpectedUnavailableException extends ServiceUnavailableException {}
