/**
 * Local defaults for settings the environment doesn't give. The database name
 * and credentials have none: point them at a migrated database.
 */
process.env.DATABASE_HOST ??= 'localhost';
process.env.DATABASE_PORT ??= '5432';
process.env.REDIS_HOST ??= 'localhost';
process.env.BETTER_AUTH_SECRET ??= 'e2e-tests-only-better-auth-secret';
process.env.BETTER_AUTH_BASE_URL ??= 'http://localhost:5000';
process.env.DATABASE_CREDENTIALS_ENCRYPTION_KEY ??= Buffer.alloc(
  32,
  'e2e',
).toString('base64');

// Tests sign up made-up users. Never email them.
process.env.SMTP_HOST = '';
