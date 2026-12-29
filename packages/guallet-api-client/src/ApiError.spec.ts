import { describe, expect, it } from 'vitest';
import { ApiError } from './GualletClient';

describe('ApiError.readBody', () => {
  it.each([
    ['{"patternErrors":[]}', { patternErrors: [] }],
    ['null', {}],
    ['<html>Error</html>', {}],
  ])('reads %s', async (body, expected) => {
    const error = new ApiError('', 400, new Response(body, { status: 400 }));
    await expect(error.readBody()).resolves.toEqual(expected);
  });
});

describe('ApiError.readDetail', () => {
  const read = (body: string) =>
    new ApiError('', 400, new Response(body, { status: 400 })).readDetail();

  it.each([
    [{ message: 'Too many apps' }, 'Too many apps'],
    [{ message: ['Bad name', 'Bad URL'] }, 'Bad name. Bad URL'],
    [{ message: '' }, undefined],
    [{ error: 'Bad request' }, undefined],
    [null, undefined],
  ])('reads %j', async (body, expected) => {
    await expect(read(JSON.stringify(body))).resolves.toBe(expected);
  });

  it('gives nothing for a body that is not JSON, or without a response', async () => {
    await expect(read('<html>Error</html>')).resolves.toBeUndefined();
    await expect(new ApiError('', 400).readDetail()).resolves.toBeUndefined();
  });
});
