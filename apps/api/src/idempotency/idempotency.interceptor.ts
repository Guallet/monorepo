import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
  UnprocessableEntityException,
} from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import type { Request, Response } from 'express';
import { Observable, catchError, from, mergeMap, of, throwError } from 'rxjs';
import { tokenCaller, type UserPrincipal } from 'src/auth/user-principal';
import {
  IdempotencyStore,
  type HeldKey,
  type StoredResponse,
} from './idempotency.store';

export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';
export const IDEMPOTENT_REPLAYED_HEADER = 'Idempotent-Replayed';

/** Printable ASCII, no spaces: UUIDs, ULIDs and similar all fit. */
const KEY_PATTERN = /^[\x21-\x7e]{1,255}$/;

/**
 * Client errors that can go away without a different request: the user grants
 * a scope, or the conflicting record changes. A retry must run again.
 */
const TRANSIENT_ERRORS = new Set<number>([
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.CONFLICT,
  HttpStatus.TOO_MANY_REQUESTS,
]);

/** Waits between the attempts to store the response of a finished write. */
const STORE_RETRY_DELAYS_MS = [50, 200];

/** Bounds of `Retry-After` while the first request is still running. */
const MIN_RETRY_AFTER_SECONDS = 2;
const MAX_RETRY_AFTER_SECONDS = 30;

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

type PrincipalRequest = Request & { principal?: UserPrincipal };

/**
 * `Idempotency-Key` support for writes made with an OAuth access token or a
 * personal token. Scripts and apps retry after timeouts; with a key, a retry
 * gets the first request's response instead of writing twice.
 *
 * - The first request with a key runs as usual. Its response is stored for
 *   24 hours, unless it failed with an error that may not last (5xx, 401, 403,
 *   409, 429). Then the key is released, so that a retry runs again.
 * - A retry with the same key, method, URL, body and token scopes gets the
 *   stored response, with `Idempotent-Replayed: true`.
 * - The same key with a different request or other scopes answers `422`. The
 *   stored response can hold data that the new scopes don't allow.
 * - A retry while the first request is still running answers `409` with
 *   `Retry-After`. A handler's own `409` has no such header.
 *
 * A released key repeats the whole handler, so a handler must save everything
 * in one database transaction, or be safe to repeat.
 *
 * Session requests, reads and requests without the header are untouched.
 * Keys are kept per caller: an OAuth app for one user, or a personal token.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);

  constructor(
    private readonly store: IdempotencyStore,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const http = context.switchToHttp();
    const request = http.getRequest<PrincipalRequest>();
    const principal = request.principal;
    const key = request.header(IDEMPOTENCY_KEY_HEADER);
    if (
      key === undefined ||
      !principal ||
      principal.auth.type === 'session' ||
      !WRITE_METHODS.has(request.method.toUpperCase())
    ) {
      return next.handle();
    }
    if (!KEY_PATTERN.test(key)) {
      throw new BadRequestException(
        'Idempotency-Key must be 1 to 255 printable ASCII characters without spaces',
      );
    }

    const response = http.getResponse<Response>();
    const caller = tokenCaller(principal.id, principal.auth);
    const successStatus = this.successStatus(context, request.method);

    return from(
      this.store.claim(
        principal.id,
        caller,
        key,
        fingerprint(request, principal.auth.scopes),
      ),
    ).pipe(
      mergeMap((claim) => {
        switch (claim.kind) {
          case 'claimed':
            return this.run(next, claim.held, successStatus);
          case 'replay':
            response.setHeader(IDEMPOTENT_REPLAYED_HEADER, 'true');
            return replay(claim.response);
          case 'in_progress':
            response.setHeader(
              'Retry-After',
              String(retryAfterSeconds(claim.startedAt)),
            );
            return throwError(
              () =>
                new ConflictException(
                  'A request with this Idempotency-Key is still being processed',
                ),
            );
          case 'mismatch':
            return throwError(
              () =>
                new UnprocessableEntityException(
                  'This Idempotency-Key was already used for a different request or with other token permissions',
                ),
            );
        }
      }),
    );
  }

  /** Runs the request, then stores its response or releases the key. */
  private run(
    next: CallHandler,
    held: HeldKey,
    successStatus: number,
  ): Observable<unknown> {
    return next.handle().pipe(
      // Before the success step, so it only sees the handler's own errors.
      catchError((error: unknown) => {
        const status =
          error instanceof HttpException ? error.getStatus() : undefined;
        const settled =
          status !== undefined && status < 500 && !TRANSIENT_ERRORS.has(status)
            ? this.store.complete(held, {
                status,
                body: (error as HttpException).getResponse(),
              })
            : this.store.release(held);
        return from(this.settle(settled)).pipe(
          mergeMap(() => throwError(() => error)),
        );
      }),
      mergeMap(async (body) => {
        await this.settle(
          this.completeWrite(held, { status: successStatus, body }),
        );
        return body;
      }),
    );
  }

  /**
   * Stores the response of a write that has been saved. Tries more than once:
   * without it, a retry repeats the write once the key is stale.
   */
  private async completeWrite(
    held: HeldKey,
    response: StoredResponse,
  ): Promise<void> {
    for (const delay of STORE_RETRY_DELAYS_MS) {
      try {
        return await this.store.complete(held, response);
      } catch {
        await setTimeout(delay);
      }
    }
    await this.store.complete(held, response);
  }

  /**
   * The request is already done, so failing to update its key must not change
   * the answer. The key then stays in progress: retries get `409` rather than
   * writing again, until it is stale.
   */
  private async settle(update: Promise<void>): Promise<void> {
    try {
      await update;
    } catch (error) {
      this.logger.error(
        'Could not update an idempotency key',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /** The status Nest sends for a successful response of this handler. */
  private successStatus(context: ExecutionContext, method: string): number {
    const declared = this.reflector.get<number | undefined>(
      HTTP_CODE_METADATA,
      context.getHandler(),
    );
    if (declared !== undefined) {
      return declared;
    }
    return method.toUpperCase() === 'POST' ? HttpStatus.CREATED : HttpStatus.OK;
  }
}

/**
 * As long as the request has been running so far, so that retries back off
 * and do not use up the caller's rate limit.
 */
const retryAfterSeconds = (startedAt: Date): number =>
  Math.min(
    Math.max(
      Math.ceil((Date.now() - startedAt.getTime()) / 1000),
      MIN_RETRY_AFTER_SECONDS,
    ),
    MAX_RETRY_AFTER_SECONDS,
  );

/** The stored response again: its body, or its error. */
const replay = (stored: StoredResponse): Observable<unknown> =>
  stored.status >= 400
    ? throwError(
        () => new HttpException(stored.body as string | object, stored.status),
      )
    : of(stored.body);

/**
 * What makes two requests "the same": method, path with query, body and the
 * scopes of the token, in any order. The body is serialised with sorted keys, so that key order does not count.
 */
export const fingerprint = (
  request: Request,
  scopes: readonly string[],
): string =>
  createHash('sha256')
    .update(request.method.toUpperCase())
    .update('\n')
    .update(request.originalUrl)
    .update('\n')
    .update(canonicalJson(request.body))
    .update('\n')
    .update([...new Set(scopes)].sort(compareNames).join(' '))
    .digest('hex');

/** By code unit: `localeCompare` could differ between servers. */
const compareNames = (a: string, b: string): number => {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
};

const canonicalJson = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => compareNames(a, b));
    return `{${entries
      .map(([name, item]) => `${JSON.stringify(name)}:${canonicalJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
};
