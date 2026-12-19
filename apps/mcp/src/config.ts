import { z } from 'zod';

/** Read-only access to the user's Guallet data. Must match the API scope. */
export const READ_SCOPE = 'guallet:read';

/** Removes trailing slashes without a backtracking regular expression. */
const trimTrailingSlash = (value: string): string => {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') {
    end -= 1;
  }
  return value.slice(0, end);
};

const environmentSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5100),
    /**
     * Public, canonical URL of the MCP endpoint (RFC 8707 resource). Must
     * equal the API's MCP_RESOURCE_URL: access tokens are audience-bound to it.
     */
    MCP_RESOURCE_URL: z.url(),
    /** Base URL the MCP app uses to reach the Guallet API. */
    GUALLET_API_URL: z.url().transform(trimTrailingSlash),
    /**
     * Public issuer of the API's authorization server. Defaults to the API URL
     * plus Better Auth's `/auth` base path; set it when the MCP app reaches the
     * API through a private URL.
     */
    GUALLET_AUTH_ISSUER: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().transform(trimTrailingSlash).optional(),
    ),
    /** Shared secret for the API's internal MCP data endpoints. */
    MCP_INTERNAL_API_KEY: z.string().min(32),
    API_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(100)
      .max(60_000)
      .default(10_000),
  })
  .loose();

export interface McpAppConfig {
  port: number;
  resourceUrl: string;
  apiUrl: string;
  issuer: string;
  jwksUrl: string;
  internalApiKey: string;
  apiRequestTimeoutMs: number;
}

export const loadConfig = (environment: NodeJS.ProcessEnv): McpAppConfig => {
  const parsed = environmentSchema.parse(environment);
  const issuer = parsed.GUALLET_AUTH_ISSUER ?? `${parsed.GUALLET_API_URL}/auth`;
  const resource = new URL(parsed.MCP_RESOURCE_URL);
  if (resource.search || resource.hash) {
    throw new Error('MCP_RESOURCE_URL must not contain a query or fragment');
  }

  return {
    port: parsed.PORT,
    resourceUrl: parsed.MCP_RESOURCE_URL,
    apiUrl: parsed.GUALLET_API_URL,
    issuer,
    // Fetched by the MCP app itself, so it uses the API URL it can reach.
    jwksUrl: `${parsed.GUALLET_API_URL}/auth/jwks`,
    internalApiKey: parsed.MCP_INTERNAL_API_KEY,
    apiRequestTimeoutMs: parsed.API_REQUEST_TIMEOUT_MS,
  };
};
