import type { OpenAPIObject } from '@nestjs/swagger';
import { OAUTH2_SECURITY_SCHEME } from 'src/auth/api-scopes.decorator';

const WRITE_METHODS = ['post', 'put', 'patch', 'delete'] as const;

const IDEMPOTENCY_KEY_PARAMETER = {
  name: 'Idempotency-Key',
  in: 'header' as const,
  required: false,
  description:
    'Token requests only. A unique value, such as a UUID, for this write. A retry with the same key, method, URL and body within 24 hours gets the first response (with `Idempotent-Replayed: true`) instead of writing again. Reusing a key for a different request answers 422; a retry while the first request is still running answers 409.',
  schema: { type: 'string', minLength: 1, maxLength: 255 },
};

/**
 * Documents the `Idempotency-Key` header on every write that accepts tokens,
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
    }
  }
  return document;
};
