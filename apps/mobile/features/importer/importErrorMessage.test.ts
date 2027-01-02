import { ApiError } from '@guallet/api-client';
import { expect, it } from 'vitest';
import { importErrorMessage } from './importErrorMessage';

const apiError = (status: number, message: string) =>
  new ApiError('', status, Response.json({ message }, { status }));

it.each([
  [
    apiError(429, 'ThrottlerException: Too Many Requests'),
    'Too many imports. Nothing was imported. Wait a minute and try again.',
  ],
  [apiError(400, 'Row 2 has no date'), 'Row 2 has no date'],
  [new Error('Network request failed'), 'Network request failed'],
])('explains %s', async (error, message) => {
  await expect(importErrorMessage(error)).resolves.toBe(message);
});
