import { addExact, subtractExact } from './exact-decimal';

describe('exact decimals', () => {
  it.each([
    [0.1, 0.2, 0.3],
    ['100000000.10', '0.10', 100000000.2],
    ['-0.50', 0.25, -0.25],
    [0.00000015, '1', 1.00000015],
    [5, -5, 0],
  ])('adds %s and %s', (a, b, expected) => {
    expect(addExact(a, b)).toBe(expected);
  });

  it.each([
    ['100.30', 100.1, 0.2],
    [100000000.2, '100000000.10', 0.1],
  ])('subtracts from %s, %s', (a, b, expected) => {
    expect(subtractExact(a, b)).toBe(expected);
  });
});
