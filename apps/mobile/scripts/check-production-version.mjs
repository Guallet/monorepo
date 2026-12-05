import { readFileSync } from 'node:fs';

// Usage: git show <sha>:apps/mobile/app.config.ts |
//   node scripts/check-production-version.mjs
// The previous release config arrives on stdin, so the script opens only its
// own fixed config path and never spawns a process.
const configPath = 'app.config.ts';
const previousConfig = readFileSync(0, 'utf8');

if (!previousConfig.trim()) {
  throw new Error('Pipe the previous app.config.ts to stdin');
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
const previousVersion = readVersion(previousConfig, 'the previous config');

if (currentVersion === previousVersion) {
  throw new Error(
    `Production version must change from ${previousVersion} before releasing`,
  );
}

console.log(
  `Production version changed: ${previousVersion} -> ${currentVersion}`,
);
