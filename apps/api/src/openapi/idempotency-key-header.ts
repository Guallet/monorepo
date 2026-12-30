import type { OpenAPIObject } from '@nestjs/swagger';
import { OAUTH2_SECURITY_SCHEME } from 'src/auth/api-scopes.decorator';

const WRITE_METHODS = ['post', 'put', 'patch', 'delete'] as const;

const IDEMPOTENCY_KEY_PARAMETER = {
  name: 'Idempotency-Key',
  in: 'header' as const,
  required: false,
  description:
    'Token requests only. A unique value, such as a UUID, for this write. A retry with the same key, method, URL, body and token scopes within 24 hours gets the first response (with `Idempotent-Replayed: true`) instead of writing again. Reusing a key for a different request, or after the token scopes changed, answers 422; a retry while the first request is still running answers 409 with `Retry-After`.',
  schema: { type: 'string', minLength: 1, maxLength: 255 },
};

const IDEMPOTENCY_RESPONSES = {
  '409': {
    description:
      'With `Retry-After`: the first request with this `Idempotency-Key` is still running. Without it: a conflict with existing data.',
  },
  '422': {
    description:
      'The `Idempotency-Key` was already used for a different request, or with other token scopes.',
  },
};

const REPLAYED_HEADER = {
  'Idempotent-Replayed': {
    description:
      '`true` when this is the stored response of an earlier request with the same `Idempotency-Key`',
    schema: { type: 'string' as const, enum: ['true'] },
  },
};

/**
 * Documents the `Idempotency-Key` header and its responses on every write that accepts tokens,
 * that is every write operation that lists the `oauth2` scheme.
 */
export const addIdempotencyKeyHeader = (
  document: OpenAPIObject,
): OpenAPIObject => {
  for (const pathItem of Object.values(document.paths)) {
    for (const method of WRITE_METHODS) {
      const operation = pathItem[method];
      const acceptsTokens = operation?.security?.some(
        (requirement) => OAUTH2_SECURITY_SCHEME in requirement,
      );
      if (!operation || !acceptsTokens) {
        continue;
      }
      operation.parameters = [
        ...(operation.parameters ?? []),
        { ...IDEMPOTENCY_KEY_PARAMETER },
      ];
      for (const [status, response] of Object.entries(operation.responses)) {
        if (status.startsWith('2') && response && !('$ref' in response)) {
          response.headers = { ...response.headers, ...REPLAYED_HEADER };
        }
      }
      // An endpoint's own description of these statuses wins.
      operation.responses = {
        ...IDEMPOTENCY_RESPONSES,
        ...operation.responses,
      };
    }
  }
  return document;
};
