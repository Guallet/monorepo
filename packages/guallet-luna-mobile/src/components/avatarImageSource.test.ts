import { describe, expect, it } from 'vitest';
import { avatarImageSource } from './avatarImageSource';

describe('avatarImageSource', () => {
  it('preserves a single URI source with length metadata', () => {
    const source = { uri: 'https://example.test/avatar.png', length: 123 };
    expect(avatarImageSource(source)).toBe(source);
  });

  it('copies a readonly list of image candidates in order', () => {
    const sources = Object.freeze([{ uri: 'small.png' }, { uri: 'large.png' }]);
    const result = avatarImageSource(sources);
    expect(result).toEqual(sources);
    expect(result).not.toBe(sources);
  });

  it('passes through a local asset ID', () => {
    expect(avatarImageSource(42)).toBe(42);
  });
});
