import { readdirSync } from 'node:fs';

const maps = readdirSync(new URL('../dist/', import.meta.url), {
  recursive: true,
}).filter((file) => file.endsWith('.map'));

if (maps.length) {
  throw new Error(`Source maps left in the web build: ${maps.join(', ')}`);
}
