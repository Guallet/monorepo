/**
 * Inert values for the variables `AppModule` validates on import. Imported
 * first by the OpenAPI export, which boots the app in preview mode and opens
 * no connection, so these are never used. Real values always win.
 */
const PLACEHOLDER_ENV: Record<string, string> = {
  DATABASE_USERNAME: 'openapi',
  DATABASE_PASSWORD: 'openapi',
  DATABASE_NAME: 'openapi',
  REDIS_HOST: 'localhost',
  BETTER_AUTH_SECRET: 'openapi-placeholder-secret',
  BETTER_AUTH_BASE_URL: 'http://localhost:5000',
  DATABASE_CREDENTIALS_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
};

for (const [name, value] of Object.entries(PLACEHOLDER_ENV)) {
  process.env[name] ??= value;
}
