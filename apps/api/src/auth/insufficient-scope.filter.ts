import { ArgumentsHost, Catch, ForbiddenException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';
import type { ApiScope } from './api-scopes';

/** A token without a scope that this request needs. */
export class InsufficientScopeException extends ForbiddenException {
  constructor(
    message: string,
    readonly requiredScopes: readonly ApiScope[],
  ) {
    super(message);
  }
}

/** Tells the client which scopes to ask the user for (RFC 6750). */
@Catch(InsufficientScopeException)
export class InsufficientScopeFilter extends BaseExceptionFilter {
  override catch(exception: InsufficientScopeException, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .setHeader(
        'WWW-Authenticate',
        `Bearer error="insufficient_scope", scope="${exception.requiredScopes.join(' ')}"`,
      );
    super.catch(exception, host);
  }
}
