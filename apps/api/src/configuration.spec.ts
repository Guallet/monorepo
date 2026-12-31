import {
  buildOAuthProviderConfig,
  environmentSchema,
  getEmailWebappUrl,
  parseEnvironment,
} from './configuration';

const validEnvironment = {
  ENVIRONMENT: 'production',
  DATABASE_HOST: 'localhost',
  DATABASE_PORT: '5433',
  DATABASE_USERNAME: 'guallet',
  DATABASE_PASSWORD: 'password',
  DATABASE_NAME: 'guallet',
  DATABASE_SSL_ENABLED: 'true',
  REDIS_HOST: 'redis',
  REDIS_PORT: '6380',
  REDIS_PASSWORD: '',
  BETTER_AUTH_SECRET: 'auth-secret',
  BETTER_AUTH_BASE_URL: 'http://localhost:5000',
  DATABASE_CREDENTIALS_ENCRYPTION_KEY: 'encryption-key',
  UNDECLARED_VARIABLE: 'preserved',
};

describe('webapp URL for emails', () => {
  it.each([
    ['https://app.example.com/', 'https://api.example.com', true],
    ['http://localhost:3000', 'http://localhost:5000', true],
    // The sample value, left in a public deployment.
    ['http://localhost:3000', 'https://api.example.com', false],
    [undefined, 'https://api.example.com', false],
  ])('is %s with the API at %s: %s', (webappUrl, apiUrl, isUsed) => {
    expect(
      getEmailWebappUrl({
        WEBAPP_URL: webappUrl,
        BETTER_AUTH_BASE_URL: apiUrl,
      }),
    ).toBe(isUsed ? webappUrl?.replace(/\/$/, '') : undefined);
  });
});

describe('environment configuration', () => {
  it('coerces supported environment values and preserves unknown values', () => {
    const parsed = parseEnvironment(validEnvironment);

    expect(parsed.DATABASE_PORT).toBe(5433);
    expect(parsed.DATABASE_SSL_ENABLED).toBe(true);
    expect(parsed.REDIS_PORT).toBe(6380);
    expect((parsed as Record<string, unknown>).UNDECLARED_VARIABLE).toBe(
      'preserved',
    );
  });

  it('applies defaults', () => {
    const environment: NodeJS.ProcessEnv = { ...validEnvironment };
    delete environment.ENVIRONMENT;
    delete environment.DATABASE_SSL_ENABLED;
    delete environment.REDIS_PORT;

    const parsed = parseEnvironment(environment);

    expect(parsed.ENVIRONMENT).toBe('development');
    expect(parsed.DATABASE_SSL_ENABLED).toBe(false);
    expect(parsed.REDIS_PORT).toBe(6379);
  });

  it('starts in production without the TLS settings', () => {
    const parsed = parseEnvironment({
      ...validEnvironment,
      ENVIRONMENT: 'production',
      DATABASE_SSL_ENABLED: undefined,
    });

    expect(parsed.DATABASE_SSL_ENABLED).toBe(false);
  });

  it('names the setting when the CA certificate would be ignored', () => {
    expect(() =>
      parseEnvironment({
        ...validEnvironment,
        DATABASE_SSL_ENABLED: 'false',
        DATABASE_SSL_CA: 'provider.crt',
      }),
    ).toThrow(/DATABASE_SSL_CA needs DATABASE_SSL_ENABLED=true/);
  });

  it('applies defaults to empty environment values', () => {
    const parsed = parseEnvironment({
      ...validEnvironment,
      DATABASE_SSL_ENABLED: '',
      REDIS_PORT: '',
    });

    expect(parsed.DATABASE_SSL_ENABLED).toBe(false);
    expect(parsed.REDIS_PORT).toBe(6379);
  });

  it('allows empty optional values', () => {
    const parsed = parseEnvironment(validEnvironment);

    expect(parsed.REDIS_PASSWORD).toBe('');
  });

  it.each([
    ['DATABASE_HOST', ''],
    ['DATABASE_PORT', 'not-a-number'],
    ['DATABASE_SSL_ENABLED', 'not-a-boolean'],
    ['ENVIRONMENT', 'test'],
  ])('rejects invalid %s values', (key, value) => {
    const result = environmentSchema.safeParse({
      ...validEnvironment,
      [key]: value,
    });

    expect(result.success).toBe(false);
    if (result.success) {
      return;
    }

    expect(result.error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: [key] })]),
    );
  });

  it('rejects missing required values', () => {
    const environment: NodeJS.ProcessEnv = { ...validEnvironment };
    delete environment.DATABASE_CREDENTIALS_ENCRYPTION_KEY;

    const result = environmentSchema.safeParse(environment);

    expect(result.success).toBe(false);
    if (result.success) {
      return;
    }

    expect(result.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ['DATABASE_CREDENTIALS_ENCRYPTION_KEY'],
        }),
      ]),
    );
  });
});

describe('MCP configuration', () => {
  const mcpEnvironment = {
    ...validEnvironment,
    MCP_RESOURCE_URL: 'https://mcp.example.com/mcp',
    MCP_INTERNAL_API_KEY: 'k'.repeat(32),
    WEBAPP_URL: 'https://app.example.com/',
  };

  it('leaves the OAuth provider disabled when no resource URL is set', () => {
    const parsed = parseEnvironment({ ...validEnvironment, WEBAPP_URL: '' });

    expect(buildOAuthProviderConfig(parsed)).toBeUndefined();
  });

  it('builds the MCP configuration and trims the webapp URL', () => {
    const parsed = parseEnvironment(mcpEnvironment);

    expect(buildOAuthProviderConfig(parsed)).toEqual({
      webappUrl: 'https://app.example.com',
      mcpResourceUrl: 'https://mcp.example.com/mcp',
      apiResourceUrl: undefined,
    });
  });

  it.each(['MCP_INTERNAL_API_KEY', 'WEBAPP_URL'])(
    'requires %s when the MCP resource URL is set',
    (key) => {
      const result = environmentSchema.safeParse({
        ...mcpEnvironment,
        [key]: '',
      });

      expect(result.success).toBe(false);
    },
  );

  it('rejects a short internal API key', () => {
    const result = environmentSchema.safeParse({
      ...mcpEnvironment,
      MCP_INTERNAL_API_KEY: 'short',
    });

    expect(result.success).toBe(false);
  });
});

describe('API resource configuration', () => {
  const apiEnvironment = {
    ...validEnvironment,
    API_RESOURCE_URL: 'https://api.example.com',
    WEBAPP_URL: 'https://app.example.com',
  };

  it('enables the OAuth provider without MCP', () => {
    const parsed = parseEnvironment(apiEnvironment);

    expect(buildOAuthProviderConfig(parsed)).toEqual({
      webappUrl: 'https://app.example.com',
      mcpResourceUrl: undefined,
      apiResourceUrl: 'https://api.example.com',
    });
  });

  it('enables both resources together', () => {
    const parsed = parseEnvironment({
      ...apiEnvironment,
      MCP_RESOURCE_URL: 'https://mcp.example.com/mcp',
      MCP_INTERNAL_API_KEY: 'k'.repeat(32),
    });

    expect(buildOAuthProviderConfig(parsed)).toMatchObject({
      mcpResourceUrl: 'https://mcp.example.com/mcp',
      apiResourceUrl: 'https://api.example.com',
    });
  });

  it('requires WEBAPP_URL when the API resource URL is set', () => {
    const result = environmentSchema.safeParse({
      ...apiEnvironment,
      WEBAPP_URL: '',
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['WEBAPP_URL'],
        message: 'WEBAPP_URL is required when API_RESOURCE_URL is set',
      }),
    ]);
  });

  it.each(['API_RESOURCE_URL', 'MCP_RESOURCE_URL'])(
    'rejects a fragment in %s',
    (key) => {
      const result = environmentSchema.safeParse({
        ...apiEnvironment,
        MCP_RESOURCE_URL: 'https://mcp.example.com/mcp',
        MCP_INTERNAL_API_KEY: 'k'.repeat(32),
        [key]: 'https://resource.example.com/path#part',
      });

      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: [key],
          message: `${key} must not contain a fragment`,
        }),
      ]);
    },
  );

  it.each(['https://api.example.com', 'https://api.example.com/'])(
    'rejects %s for both resources',
    (mcpResourceUrl) => {
      const result = environmentSchema.safeParse({
        ...apiEnvironment,
        MCP_RESOURCE_URL: mcpResourceUrl,
        MCP_INTERNAL_API_KEY: 'k'.repeat(32),
      });

      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: ['API_RESOURCE_URL'],
          message: 'API_RESOURCE_URL must differ from MCP_RESOURCE_URL',
        }),
      ]);
    },
  );

  it('does not require the MCP internal key without MCP', () => {
    expect(environmentSchema.safeParse(apiEnvironment).success).toBe(true);
  });
});
