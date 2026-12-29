import { loadConfig } from './config.ts';

const environment = {
  MCP_RESOURCE_URL: 'https://mcp.example.com/mcp',
  GUALLET_API_URL: 'http://api.internal:5000/',
  MCP_INTERNAL_API_KEY: 'k'.repeat(32),
};

describe('loadConfig', () => {
  it('derives the issuer and JWKS URL from the API URL', () => {
    expect(loadConfig(environment)).toEqual({
      port: 5100,
      resourceUrl: 'https://mcp.example.com/mcp',
      apiUrl: 'http://api.internal:5000',
      issuer: 'http://api.internal:5000/auth',
      jwksUrl: 'http://api.internal:5000/auth/jwks',
      internalApiKey: 'k'.repeat(32),
      apiRequestTimeoutMs: 10_000,
    });
  });

  it('uses the public issuer when the API is reached privately', () => {
    const config = loadConfig({
      ...environment,
      GUALLET_AUTH_ISSUER: 'https://api.example.com/auth/',
    });

    expect(config.issuer).toBe('https://api.example.com/auth');
    expect(config.jwksUrl).toBe('http://api.internal:5000/auth/jwks');
  });

  it.each([
    { MCP_INTERNAL_API_KEY: 'short' },
    { MCP_RESOURCE_URL: 'not a url' },
    { GUALLET_API_URL: undefined },
  ])('rejects invalid settings %#', (override) => {
    expect(() => loadConfig({ ...environment, ...override })).toThrow();
  });

  it('rejects a resource URL with a query', () => {
    expect(() =>
      loadConfig({
        ...environment,
        MCP_RESOURCE_URL: 'https://mcp.example.com/mcp?x=1',
      }),
    ).toThrow('query or fragment');
  });
});
