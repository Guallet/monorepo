import { expect, it } from 'vitest';

const routes = import.meta.glob<string>('../routes/**/*.tsx', {
  eager: true,
  import: 'default',
  query: '?raw',
});

it('exports only the route from route files', () => {
  expect(Object.keys(routes).length).toBeGreaterThan(20);

  // The router leaves an exported component, with all it imports, in the
  // bundle that every visitor downloads first.
  const exporting = Object.entries(routes)
    .filter(([, code]) => /^export (?!const Route\b)/m.test(code))
    .map(([path]) => path);
  expect(exporting).toEqual([]);
});
