import { readFileSync } from 'node:fs';

// Usage: node scripts/check-production-version.mjs <previous-app.config.ts>
// The workflow extracts the previously released config with git, so this
// script only reads files and never spawns a process.
const configPath = 'app.config.ts';
const previousConfigPath = process.argv[2];

if (!previousConfigPath) {
  throw new Error('Pass the previous app.config.ts path as the first argument');
}

function readVersion(config, source) {
  const match = config.match(/\bversion:\s*['"]([^'"]+)['"]/);
  if (!match) {
    throw new Error(`Could not find version in ${source}`);
  }
  return match[1];
}

const currentVersion = readVersion(
  readFileSync(configPath, 'utf8'),
  configPath,
);
const previousVersion = readVersion(
  readFileSync(previousConfigPath, 'utf8'),
  previousConfigPath,
);

if (currentVersion === previousVersion) {
  throw new Error(
    `Production version must change from ${previousVersion} before releasing`,
  );
}

console.log(
  `Production version changed: ${previousVersion} -> ${currentVersion}`,
);
