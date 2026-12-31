import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';

/** The `ssl` option of node-postgres. */
export type DatabaseTls = false | { rejectUnauthorized: true; ca?: string };

const optionalBoolean = z.preprocess((value) => {
  if (value === '') return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}, z.boolean().default(false));

/** The variables that decide how the API connects to PostgreSQL. */
export const databaseTlsVariables = {
  ENVIRONMENT: z.enum(['development', 'production']).default('development'),
  DATABASE_SSL_ENABLED: optionalBoolean,
  DATABASE_SSL_CA: z.string().trim().optional(),
  DATABASE_ALLOW_UNENCRYPTED: optionalBoolean,
};

const databaseTlsSchema = z.object(databaseTlsVariables);

/**
 * The only TLS policy for PostgreSQL. The API, Better Auth, the migrations and
 * the scripts must all use it, so none of them trusts what another refuses.
 *
 * With TLS, the certificate and the host name are always checked, against
 * `DATABASE_SSL_CA` or, without it, the authorities Node.js trusts.
 *
 * @param environment `process.env`, or the parsed environment
 */
export function getDatabaseTls(
  environment: Record<string, unknown>,
): DatabaseTls {
  const {
    ENVIRONMENT,
    DATABASE_SSL_ENABLED,
    DATABASE_SSL_CA,
    DATABASE_ALLOW_UNENCRYPTED,
  } = databaseTlsSchema.parse(environment);

  if (!DATABASE_SSL_ENABLED) {
    if (ENVIRONMENT === 'production' && !DATABASE_ALLOW_UNENCRYPTED) {
      throw new Error(
        'Production needs DATABASE_SSL_ENABLED=true. If the database is only reachable on a private network, set DATABASE_ALLOW_UNENCRYPTED=true instead',
      );
    }
    return false;
  }

  // Explicit, so NODE_TLS_REJECT_UNAUTHORIZED=0 can't turn the checks off.
  return {
    rejectUnauthorized: true,
    ...(DATABASE_SSL_CA ? { ca: readCertificate(DATABASE_SSL_CA) } : {}),
  };
}

const PEM_CERTIFICATES =
  /-----BEGIN CERTIFICATE-----[^-]*(?:-----END CERTIFICATE-----)?/g;

function isCertificate(pem: string): boolean {
  try {
    return Boolean(new X509Certificate(pem));
  } catch {
    return false;
  }
}

/** Reads a PEM certificate given as text or as the path of a file. */
function readCertificate(value: string): string {
  let certificate: string;
  if (value.startsWith('-----BEGIN')) {
    // Many hosts and env files only take one line, with "\n" written out.
    certificate = value.replaceAll(String.raw`\n`, '\n');
  } else {
    try {
      certificate = readFileSync(value, 'utf8');
    } catch {
      throw new Error('DATABASE_SSL_CA is not a file the API can read');
    }
  }

  // TLS ignores what it can't read, and would then trust nothing or too little.
  const certificates = certificate.match(PEM_CERTIFICATES) ?? [];
  if (certificates.length === 0 || !certificates.every(isCertificate)) {
    throw new Error('DATABASE_SSL_CA is not a PEM certificate');
  }
  return certificate;
}
