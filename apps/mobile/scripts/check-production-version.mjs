import { readFileSync } from 'node:fs';

// Usage: git tag --list 'mobile-v*' | node scripts/check-production-version.mjs
// Released versions arrive on stdin as `mobile-v<version>` tags, one per line.
// Prints the app version when it has not been released yet; fails otherwise.
// The script opens only its own fixed config path and never spawns a process.
const configPath = 'app.config.ts';
const tagPrefix = 'mobile-v';

const match = readFileSync(configPath, 'utf8').match(
  /\bversion:\s*['"]([^'"]+)['"]/,
);
if (!match) {
  throw new Error(`Could not find version in ${configPath}`);
}
const version = match[1];

const releasedVersions = new Set(
  readFileSync(0, 'utf8')
    .split('\n')
    .map((tag) => tag.trim())
    .filter((tag) => tag.startsWith(tagPrefix))
    .map((tag) => tag.slice(tagPrefix.length)),
);

if (releasedVersions.has(version)) {
  throw new Error(
    `Version ${version} was already released (${tagPrefix}${version}); bump version in ${configPath}`,
  );
}

process.stdout.write(version);
