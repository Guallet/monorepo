import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { type AddressInfo, createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSecureContext, TLSSocket } from 'node:tls';
import type { Pool } from 'pg';
import { DataSource, type DataSourceOptions } from 'typeorm';
import configuration from 'src/configuration';
import { getDatabaseTls } from './database-tls';
import { getTypeOrmOptions } from './typeorm-options';

const CONNECTED = 'Reached the server over TLS';
const CONNECTED_IN_PLAIN_TEXT = 'Reached the server without TLS';
// Protocol 3.0, which opens a connection that never asks for TLS.
const STARTUP_VERSION = 196608;
const directory = mkdtempSync(join(tmpdir(), 'guallet-tls-'));
const file = (name: string) => join(directory, name);
const openssl = (...args: string[]) =>
  execFileSync('openssl', args, { cwd: directory, stdio: 'pipe' });

function createAuthority(name: string) {
  openssl(
    ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2'],
    ...[
      '-subj',
      `/CN=${name}`,
      '-keyout',
      `${name}.key`,
      '-out',
      `${name}.crt`,
    ],
  );
}

function createCertificate(name: string, subjectAltName: string) {
  writeFileSync(file(`${name}.ext`), `subjectAltName=${subjectAltName}`);
  openssl(
    ...['req', '-newkey', 'rsa:2048', '-nodes', '-subj', `/CN=${name}`],
    ...['-keyout', `${name}.key`, '-out', `${name}.csr`],
  );
  openssl(
    ...['x509', '-req', '-in', `${name}.csr`, '-days', '2'],
    ...['-CA', 'provider.crt', '-CAkey', 'provider.key', '-CAcreateserial'],
    ...['-extfile', `${name}.ext`, '-out', `${name}.crt`],
  );
}

/** An ErrorResponse of the PostgreSQL protocol. */
function errorResponse(text: string): Buffer {
  const fields = `SFATAL\0C28000\0M${text}\0\0`;
  const message = Buffer.alloc(5 + fields.length);
  message.write('E');
  message.writeInt32BE(4 + fields.length, 1);
  message.write(fields, 5);
  return message;
}

/**
 * Speaks as much PostgreSQL as a client needs to connect, and then answers
 * with an error, so no test can take a refused certificate for a connection.
 */
async function startServer(certificate: string): Promise<Server> {
  const secureContext = createSecureContext({
    cert: readFileSync(file(`${certificate}.crt`)),
    key: readFileSync(file(`${certificate}.key`)),
  });
  const server = createServer((socket) => {
    socket.on('error', () => {});
    socket.once('data', (request: Buffer) => {
      if (request.readInt32BE(4) === STARTUP_VERSION) {
        socket.end(errorResponse(CONNECTED_IN_PLAIN_TEXT));
        return;
      }
      socket.write('S');
      const secure = new TLSSocket(socket, { isServer: true, secureContext });
      secure.on('error', () => {});
      secure.once('data', () => secure.end(errorResponse(CONNECTED)));
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  return server;
}

const environment = {
  ENVIRONMENT: 'production',
  DATABASE_USERNAME: 'guallet',
  DATABASE_PASSWORD: 'password',
  DATABASE_NAME: 'guallet',
  REDIS_HOST: 'localhost',
  BETTER_AUTH_SECRET: 'a-secret-that-is-only-used-in-tests',
  BETTER_AUTH_BASE_URL: 'http://localhost:5000',
  DATABASE_CREDENTIALS_ENCRYPTION_KEY: 'key',
};

const connectAuth = (auth: { options: { database?: unknown } }) =>
  (auth.options.database as Pool).connect();

/** Everything that opens a connection, set up as it is in production. */
const entryPoints: Record<string, () => Promise<unknown>> = {
  'the API': async () =>
    new DataSource(
      getTypeOrmOptions(configuration().database) as DataSourceOptions,
    ).initialize(),
  'Better Auth': async () => {
    const { createAuth } = await import('../auth/better-auth.js');
    const { database, auth } = configuration();
    return connectAuth(
      createAuth({ databaseConfig: database, authConfig: auth }),
    );
  },
  'the migration CLI': async () => {
    const module: { default: unknown } = await import('./data-source.js');
    return (module.default as DataSource).initialize();
  },
  'the Better Auth CLI': async () =>
    connectAuth((await import('../auth/better-auth.cli.js')).auth),
};

describe('database TLS', () => {
  const servers: Record<string, Server> = {};

  beforeAll(async () => {
    createAuthority('provider');
    createAuthority('other');
    createCertificate('localhost', 'DNS:localhost');
    createCertificate('address', 'IP:127.0.0.1');
    createCertificate('elsewhere', 'DNS:db.example.com');
    for (const name of ['localhost', 'address', 'elsewhere']) {
      servers[name] = await startServer(name);
    }
  }, 30_000);

  afterAll(() => {
    for (const server of Object.values(servers)) server.close();
    rmSync(directory, { recursive: true });
  });

  beforeEach(() => {
    vi.resetModules();
    for (const [name, value] of Object.entries(environment)) {
      vi.stubEnv(name, value);
    }
  });

  afterEach(() => vi.unstubAllEnvs());

  describe.each(Object.entries(entryPoints))('of %s', (_name, connect) => {
    const connectTo = async (server: string, host: string, ca?: string) => {
      vi.stubEnv('DATABASE_SSL_ENABLED', 'true');
      vi.stubEnv('DATABASE_SSL_CA', ca && file(ca));
      vi.stubEnv('DATABASE_HOST', host);
      const { port } = servers[server].address() as AddressInfo;
      vi.stubEnv('DATABASE_PORT', String(port));
      return connect();
    };

    it.each([
      ['localhost', 'localhost'],
      ['address', '127.0.0.1'],
    ])('trusts a certificate for the %s of the host', async (server, host) => {
      await expect(connectTo(server, host, 'provider.crt')).rejects.toThrow(
        CONNECTED,
      );
    });

    it.each(['localhost', 'elsewhere'])(
      'only encrypts without a CA certificate (%s)',
      async (server) => {
        await expect(connectTo(server, 'localhost')).rejects.toThrow(CONNECTED);
      },
    );

    it('refuses a certificate of another authority', async () => {
      await expect(
        connectTo('localhost', 'localhost', 'other.crt'),
      ).rejects.toThrow(/certificate/);
    });

    it('refuses a certificate for another host', async () => {
      await expect(
        connectTo('elsewhere', 'localhost', 'provider.crt'),
      ).rejects.toThrow(/does not match certificate's altnames/);
    });

    it('connects without TLS in production without the settings', async () => {
      vi.stubEnv('DATABASE_SSL_ENABLED', undefined);
      vi.stubEnv('DATABASE_SSL_CA', undefined);
      vi.stubEnv('DATABASE_HOST', '127.0.0.1');
      const { port } = servers.address.address() as AddressInfo;
      vi.stubEnv('DATABASE_PORT', String(port));

      await expect(connect()).rejects.toThrow(CONNECTED_IN_PLAIN_TEXT);
    });
  });

  describe('of the role script', () => {
    const run = (variables: NodeJS.ProcessEnv) =>
      spawnSync(
        process.execPath,
        [
          ...['-r', 'ts-node/register'],
          ...['-r', 'tsconfig-paths/register', 'scripts/set-user-role.ts'],
          ...['--email', 'someone@example.com', '--role', 'admin'],
        ],
        {
          cwd: join(__dirname, '../..'),
          encoding: 'utf8',
          // Empty values, so that a local .env doesn't fill them in.
          env: {
            ...process.env,
            ENVIRONMENT: '',
            DATABASE_SSL: '',
            DATABASE_SSL_ENABLED: '',
            DATABASE_SSL_CA: '',
            DATABASE_HOST: 'localhost',
            DATABASE_PORT: '1',
            ...variables,
          },
        },
      ).stderr;

    it.each([{}, { DATABASE_SSL_ENABLED: 'false' }])(
      'refuses the old variable without the new one: %o',
      (variables) => {
        const output = run({
          ENVIRONMENT: 'development',
          DATABASE_SSL: 'true',
          ...variables,
        });

        expect(output).toContain('Set DATABASE_SSL_ENABLED=true instead');
        expect(output).not.toContain('ECONNREFUSED');
      },
      20_000,
    );

    it.each([
      { DATABASE_SSL: 'false' },
      { DATABASE_SSL: 'true', DATABASE_SSL_ENABLED: 'true' },
    ])(
      'connects with %o',
      (variables) => {
        expect(run({ ENVIRONMENT: 'development', ...variables })).toContain(
          'ECONNREFUSED',
        );
      },
      20_000,
    );
  });

  it('takes the certificate as text in one line', () => {
    const ca = readFileSync(file('provider.crt'), 'utf8').trim();

    expect(
      getDatabaseTls({
        DATABASE_SSL_ENABLED: 'true',
        DATABASE_SSL_CA: ca.replaceAll('\n', String.raw`\n`),
      }),
    ).toEqual({ rejectUnauthorized: true, ca });
  });

  it('refuses a CA certificate that it would ignore', () => {
    expect(() =>
      getDatabaseTls({ DATABASE_SSL_CA: file('provider.crt') }),
    ).toThrow('DATABASE_SSL_CA needs DATABASE_SSL_ENABLED=true');
  });

  it.each([
    ['missing.crt', 'is not a file the API can read'],
    ['provider.key', 'is not a PEM certificate'],
    ['-----BEGIN CERTIFICATE-----cut', 'is not a PEM certificate'],
  ])('refuses %s as the CA certificate', (ca, message) => {
    expect(() =>
      getDatabaseTls({
        DATABASE_SSL_ENABLED: 'true',
        DATABASE_SSL_CA: ca.startsWith('-') ? ca : file(ca),
      }),
    ).toThrow(`DATABASE_SSL_CA ${message}`);
  });

  it.each([
    [{}],
    [{ ENVIRONMENT: 'development', DATABASE_SSL_ENABLED: '' }],
    [{ ENVIRONMENT: 'production' }],
  ])('connects without TLS with %o', (variables) => {
    expect(getDatabaseTls(variables)).toBe(false);
  });
});
