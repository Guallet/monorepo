import { ConfigService } from '@nestjs/config';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import type { CryptoKey, JWK } from 'jose';
import type { DataSource } from 'typeorm';
import { AppConfig } from 'src/configuration';
import { McpAccessTokenVerifier } from './mcp-access-token.verifier';

const ISSUER = 'http://localhost:5000/auth';
const RESOURCE = 'http://localhost:5100/mcp';

describe('McpAccessTokenVerifier', () => {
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
    consentRows = [{ '?column?': 1 }];
    getJwks = vi.fn(async () => ({ keys: [publicJwk] }));
    query = vi.fn(async () => consentRows);
  });

  const createVerifier = (mcpEnabled = true) =>
    new McpAccessTokenVerifier(
      { instance: { api: { getJwks } } } as unknown as AuthService,
      { query } as unknown as DataSource,
      {
        get: () => ({
          baseUrl: 'http://localhost:5000/',
          mcp: mcpEnabled ? { resourceUrl: RESOURCE } : undefined,
        }),
      } as unknown as ConfigService<AppConfig>,
    );

  const sign = (
    claims: Record<string, unknown> = {},
    { typ = 'at+jwt', audience = RESOURCE, issuer = ISSUER, kid = 'k1' } = {},
  ) =>
    new SignJWT({ azp: 'client-1', scope: 'openid guallet:read', ...claims })
      .setProtectedHeader({ alg: 'EdDSA', typ, kid })
      .setSubject('user-1')
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey);

  it('accepts a valid access token with a live consent', async () => {
    await expect(createVerifier().verify(await sign())).resolves.toEqual({
      userId: 'user-1',
      clientId: 'client-1',
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      'user-1',
      'client-1',
      '["guallet:read"]',
    ]);
  });

  it('refuses a token whose consent was revoked', async () => {
    consentRows = [];
    await expect(createVerifier().verify(await sign())).resolves.toBeNull();
  });

  it.each([
    ['an ID token', () => sign({}, { typ: 'JWT' })],
    ['another audience', () => sign({}, { audience: 'http://other/mcp' })],
    ['another issuer', () => sign({}, { issuer: 'http://evil/auth' })],
    ['no read scope', () => sign({ scope: 'openid' })],
    ['no client', () => sign({ azp: undefined })],
  ])('refuses %s', async (_name, token) => {
    await expect(createVerifier().verify(await token())).resolves.toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('refuses a token signed with an unknown key', async () => {
    const other = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
    const token = await new SignJWT({ azp: 'client-1', scope: 'guallet:read' })
      .setProtectedHeader({ alg: 'EdDSA', typ: 'at+jwt', kid: 'k1' })
      .setSubject('user-1')
      .setIssuer(ISSUER)
      .setAudience(RESOURCE)
      .setExpirationTime('1h')
      .sign(other.privateKey);

    await expect(createVerifier().verify(token)).resolves.toBeNull();
  });

  it('reloads the key set once for a rotated key', async () => {
    const verifier = createVerifier();
    await verifier.verify(await sign());
    const rotated = { ...publicJwk, kid: 'k2' };
    getJwks.mockResolvedValue({ keys: [publicJwk, rotated] });

    await expect(
      verifier.verify(await sign({}, { kid: 'k2' })),
    ).resolves.not.toBeNull();
    expect(getJwks).toHaveBeenCalledTimes(2);
  });

  it('refuses everything when MCP is disabled', async () => {
    await expect(
      createVerifier(false).verify(await sign()),
    ).resolves.toBeNull();
    expect(getJwks).not.toHaveBeenCalled();
  });
});
