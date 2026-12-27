import type { OpenAPIObject } from '@nestjs/swagger';
import { addIdempotencyKeyHeader } from './idempotency-key-header';

const tokenSecurity = [
  { oauth2: ['accounts:write'] },
  { 'personal-token': [] },
];

describe('addIdempotencyKeyHeader', () => {
  it('documents the header on token writes only', () => {
    const document = {
      openapi: '3.0.0',
      info: { title: 't', version: '1' },
      paths: {
        '/accounts': {
          get: { responses: {}, security: [{ oauth2: ['accounts:read'] }] },
          post: {
            responses: { '201': { description: 'Created' } },
            security: tokenSecurity,
          },
        },
        '/accounts/{id}': {
          patch: {
            responses: {},
            security: tokenSecurity,
            parameters: [{ name: 'id', in: 'path', required: true }],
          },
          delete: { responses: {}, security: tokenSecurity },
        },
        '/personal-tokens': {
          post: { responses: {} },
        },
      },
    } as unknown as OpenAPIObject;

    const paths = addIdempotencyKeyHeader(document).paths;
    const names = (operation?: OpenAPIObject['paths'][string]['post']) =>
      (operation?.parameters ?? []).map((parameter) =>
        'name' in parameter ? parameter.name : '$ref',
      );

    expect(names(paths['/accounts'].get)).toEqual([]);
    expect(names(paths['/accounts'].post)).toEqual(['Idempotency-Key']);
    expect(names(paths['/accounts/{id}'].patch)).toEqual([
      'id',
      'Idempotency-Key',
    ]);
    expect(names(paths['/accounts/{id}'].delete)).toEqual(['Idempotency-Key']);
    expect(names(paths['/personal-tokens'].post)).toEqual([]);
    expect(paths['/personal-tokens'].post?.responses).toEqual({});
    expect(paths['/accounts'].post?.responses).toMatchObject({
      '201': {
        headers: { 'Idempotent-Replayed': expect.anything() as object },
      },
      '409': expect.anything() as object,
      '422': expect.anything() as object,
    });
  });
});
