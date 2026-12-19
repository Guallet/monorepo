import { ConfigService } from '@nestjs/config';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import type { CryptoKey, JWK } from 'jose';
import type { DataSource } from 'typeorm';
import { AppConfig } from 'src/configuration';
import { AccessTokenVerifier } from './access-token.verifier';

const ISSUER = 'http://localhost:5000/auth';
const MCP_RESOURCE = 'http://localhost:5100/mcp';
const API_RESOURCE = 'http://localhost:5000';

describe('AccessTokenVerifier', () => {
  let privateKey: CryptoKey;
  let publicJwk: JWK;
  let consentRows: unknown[];
  let getJwks: ReturnType<typeof vi.fn>;
  let query: ReturnType<typeof vi.fn>;

  beforeAll(async () => {
    const pair = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
    privateKey = pair.privateKey;
    publicJwk = {
      ...(await exportJWK(pair.publicKey)),
      kid: 'k1',
      alg: 'EdDSA',
    };
  });

  beforeEach(() => {
    consentRows = [{ email: 'user@example.com' }];
    getJwks = vi.fn(async () => ({ keys: [publicJwk] }));
    query = vi.fn(async () => consentRows);
  });

  const createVerifier = (enabled = true) =>
    new AccessTokenVerifier(
      { instance: { api: { getJwks } } } as unknown as AuthService,
      { query } as unknown as DataSource,
      {
        get: () => ({
          baseUrl: 'http://localhost:5000/',
          oauth: enabled
            ? {
                webappUrl: 'http://localhost:3000',
                mcpResourceUrl: MCP_RESOURCE,
                apiResourceUrl: API_RESOURCE,
              }
            : undefined,
        }),
      } as unknown as ConfigService<AppConfig>,
    );

  const sign = (
    claims: Record<string, unknown> = {},
    {
      typ = 'at+jwt',
      audience = API_RESOURCE as string | string[],
      issuer = ISSUER,
      kid = 'k1',
    } = {},
  ) =>
    new SignJWT({
      azp: 'client-1',
      scope: 'openid transactions:read',
      ...claims,
    })
      .setProtectedHeader({ alg: 'EdDSA', typ, kid })
      .setSubject('user-1')
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey);

  describe('verify', () => {
    it('returns the user, client and scopes of a valid token', async () => {
      await expect(
        createVerifier().verify(await sign(), API_RESOURCE),
      ).resolves.toEqual({
        userId: 'user-1',
        clientId: 'client-1',
        scopes: ['openid', 'transactions:read'],
      });
    });

    it('accepts a token bound to several resources', async () => {
      const token = await sign({}, { audience: [MCP_RESOURCE, API_RESOURCE] });

      await expect(
        createVerifier().verify(token, API_RESOURCE),
      ).resolves.not.toBeNull();
    });

    it('refuses an MCP token where an API token is expected', async () => {
      const token = await sign(
        { scope: 'openid guallet:read' },
        { audience: MCP_RESOURCE },
      );

      await expect(
        createVerifier().verify(token, API_RESOURCE),
      ).resolves.toBeNull();
    });

    it.each([
      ['an ID token', () => sign({}, { typ: 'JWT' })],
      ['another audience', () => sign({}, { audience: 'http://other' })],
      ['another issuer', () => sign({}, { issuer: 'http://evil/auth' })],
      ['no scope claim', () => sign({ scope: undefined })],
      ['no client', () => sign({ azp: undefined })],
    ])('refuses %s', async (_name, token) => {
      await expect(
        createVerifier().verify(await token(), API_RESOURCE),
      ).resolves.toBeNull();
    });

    it('refuses a malformed token', async () => {
      await expect(
        createVerifier().verify('not-a-jwt', API_RESOURCE),
      ).resolves.toBeNull();
    });

    it('refuses an expired token', async () => {
      const token = await new SignJWT({ azp: 'client-1', scope: 'openid' })
        .setProtectedHeader({ alg: 'EdDSA', typ: 'at+jwt', kid: 'k1' })
        .setSubject('user-1')
        .setIssuer(ISSUER)
        .setAudience(API_RESOURCE)
        .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
        .sign(privateKey);

      await expect(
        createVerifier().verify(token, API_RESOURCE),
      ).resolves.toBeNull();
    });

    it('refuses a token signed with an unknown key', async () => {
      const other = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
      const token = await new SignJWT({ azp: 'client-1', scope: 'openid' })
        .setProtectedHeader({ alg: 'EdDSA', typ: 'at+jwt', kid: 'k1' })
        .setSubject('user-1')
        .setIssuer(ISSUER)
        .setAudience(API_RESOURCE)
        .setExpirationTime('1h')
        .sign(other.privateKey);

      await expect(
        createVerifier().verify(token, API_RESOURCE),
      ).resolves.toBeNull();
    });

    it('reloads the key set once for a rotated key', async () => {
      const verifier = createVerifier();
      await verifier.verify(await sign(), API_RESOURCE);
      const rotated = { ...publicJwk, kid: 'k2' };
      getJwks.mockResolvedValue({ keys: [publicJwk, rotated] });

      await expect(
        verifier.verify(await sign({}, { kid: 'k2' }), API_RESOURCE),
      ).resolves.not.toBeNull();
      expect(getJwks).toHaveBeenCalledTimes(2);
    });

    it('limits reloads per audience', async () => {
      const verifier = createVerifier();
      await verifier.verify(await sign(), API_RESOURCE);
      // A refused API token with an unknown key uses up the API's reload.
      await verifier.verify(await sign({}, { kid: 'k-unknown' }), API_RESOURCE);
      expect(getJwks).toHaveBeenCalledTimes(2);

      const rotated = { ...publicJwk, kid: 'k2' };
      getJwks.mockResolvedValue({ keys: [publicJwk, rotated] });

      // The API audience must wait for its interval...
      await expect(
        verifier.verify(await sign({}, { kid: 'k2' }), API_RESOURCE),
      ).resolves.toBeNull();
      // ...but MCP can still reload and accept the rotated key.
      await expect(
        verifier.verify(
          await sign({}, { kid: 'k2', audience: MCP_RESOURCE }),
          MCP_RESOURCE,
        ),
      ).resolves.not.toBeNull();
      expect(getJwks).toHaveBeenCalledTimes(3);
    });

    it('refuses everything when the OAuth provider is disabled', async () => {
      await expect(
        createVerifier(false).verify(await sign(), API_RESOURCE),
      ).resolves.toBeNull();
      expect(getJwks).not.toHaveBeenCalled();
    });
  });

  describe('findConsent', () => {
    it('returns the email when the consent grants the scopes', async () => {
      await expect(
        createVerifier().findConsent('user-1', 'client-1', [
          'transactions:read',
        ]),
      ).resolves.toEqual({ email: 'user@example.com' });
      expect(query).toHaveBeenCalledWith(expect.any(String), [
        'user-1',
        'client-1',
        '["transactions:read"]',
      ]);
    });

    it('requires an enabled client and every scope', () => {
      void createVerifier().findConsent('user-1', 'client-1', ['a', 'b']);
      const [sql] = query.mock.calls[0] as [string];

      expect(sql).toContain('"scopes" @> $3::jsonb');
      expect(sql).toContain('oc."disabled" IS NOT TRUE');
    });

    it('returns null when the consent was revoked', async () => {
      consentRows = [];

      await expect(
        createVerifier().findConsent('user-1', 'client-1', [
          'transactions:read',
        ]),
      ).resolves.toBeNull();
    });
  });
});
