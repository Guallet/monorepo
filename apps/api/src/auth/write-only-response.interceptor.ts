import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, type Observable } from 'rxjs';
import type { AuthenticatedRequest } from './api-auth.guard';
import type { ApiScope } from './api-scopes';
import { API_SCOPES_KEY } from './api-scopes.decorator';
import { hasScope } from './token-scopes';

const WRITE_SUFFIX = ':write';

/**
 * `write` does not imply `read`, but write handlers answer with the full
 * record, which holds data the caller never sent. A token without the matching
 * `read` scope gets only the `id` of each record instead. Sessions and tokens
 * with both scopes get the normal response.
 */
@Injectable()
export class WriteOnlyResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const { principal } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    const scopes =
      this.reflector.get<ApiScope[] | undefined>(
        API_SCOPES_KEY,
        context.getHandler(),
      ) ?? [];
    const mayRead =
      !principal ||
      scopes
        .filter((scope) => scope.endsWith(WRITE_SUFFIX))
        .every((scope) =>
          hasScope(
            principal,
            `${scope.slice(0, -WRITE_SUFFIX.length)}:read` as ApiScope,
          ),
        );
    return mayRead ? next.handle() : next.handle().pipe(map(toReference));
  }
}

const toReference = (body: unknown): unknown => {
  if (Array.isArray(body)) {
    return body.map(toReference);
  }
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }
  return 'id' in body ? { id: body.id } : {};
};
