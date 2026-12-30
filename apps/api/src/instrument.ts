import * as Sentry from '@sentry/nestjs';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { buildSentryOptions } from './sentry-options';

// ConfigModule reads .env too late for this file. Only the Sentry settings are
// copied, so that ConfigModule stays the one that loads the rest.
if (existsSync('.env')) {
  const file = parseEnv(readFileSync('.env', 'utf8'));
  for (const [key, value] of Object.entries(file)) {
    if (key.startsWith('SENTRY_') || key === 'ENVIRONMENT') {
      process.env[key] ??= value;
    }
  }
}

Sentry.init(buildSentryOptions(process.env));
