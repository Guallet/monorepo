import { serve } from '@hono/node-server';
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
});

const server = serve({ fetch: handler, port: config.port }, ({ port }) => {
  console.log(`Guallet MCP server ${version} listening on port ${port}`);
  console.log(`MCP endpoint: ${config.resourceUrl}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
