import { describe, expect, it } from 'vitest';
import { getQueryCacheUserChange } from './queryCacheUserChange';

describe('getQueryCacheUserChange', () => {
  it.each([
    [null, null, 'none'],
    [null, 'user-a', 'none'],
    ['user-a', 'user-a', 'none'],
    ['user-a', null, 'clear'],
    ['user-a', 'user-b', 'reset'],
  ] as const)('from %s to %s is %s', (previous, next, change) => {
    expect(getQueryCacheUserChange(previous, next)).toBe(change);
  });
});
