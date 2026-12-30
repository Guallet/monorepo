import './instrument.ts';
import { serve } from '@hono/node-server';
import * as Sentry from '@sentry/node';
import { createRequire } from 'node:module';
import { loadConfig } from './config.ts';
import { createMcpApp } from './server.ts';

const { version } = createRequire(import.meta.url)('../package.json') as {
  version: string;
};

const config = loadConfig(process.env);
const handler = createMcpApp(config, {
  version,
  onError: (error) => console.error('[mcp]', error.message),
  onUnexpectedError: (error) => {
    console.error('[mcp]', error);
    Sentry.captureException(error);
  },
});

const server = serve({ fetch: handler, port: config.port }, ({ port }) => {
  console.log(`Guallet MCP server ${version} listening on port ${port}`);
});

// Exiting drops the reports that are still being sent, so wait briefly.
const shutdown = () =>
  server.close(() => {
    void Sentry.close(2000).finally(() => process.exit(0));
  });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
