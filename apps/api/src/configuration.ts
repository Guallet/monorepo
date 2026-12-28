import { version } from '../package.json';
import { z } from 'zod';

/**
 * Environment variables validated by ConfigModule before the configuration
 * factory runs. Unknown variables are intentionally preserved to support
 * variables consumed by modules outside this file.
 */
export const environmentSchema = z
  .object({
    DECISION_ALLOW_HTTP: z.enum(['true', 'false']).default('false'),
    DECISION_PRIVATE_TARGETS: z.string().default(''),
    DECISION_ALLOWED_HOSTS: z.string().default(''),
    DECISION_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(100)
      .max(30000)
      .default(8000),
    DECISION_MAX_QUESTIONS: z.coerce.number().int().min(1).max(24).default(24),
    DECISION_REQUESTS_PER_MINUTE: z.coerce
      .number()
      .int()
      .min(1)
      .max(120)
      .default(60),
    ENVIRONMENT: z.enum(['development', 'production']).default('development'),
    DATABASE_HOST: z.string().min(1).default('localhost'),
    DATABASE_PORT: z.coerce.number().default(5432),
    DATABASE_USERNAME: z.string().min(1),
    DATABASE_PASSWORD: z.string().min(1),
    DATABASE_NAME: z.string().min(1),
    DATABASE_SSL_ENABLED: z.preprocess((value) => {
      if (value === '') {
        return undefined;
      }

      if (value === 'true') {
        return true;
      }

      if (value === 'false') {
        return false;
      }

      return value;
    }, z.boolean().default(false)),
    REDIS_HOST: z.string().min(1),
    REDIS_PORT: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().default(6379),
    ),
    REDIS_PASSWORD: z.string().optional(),
    BETTER_AUTH_SECRET: z.string().min(1),
    BETTER_AUTH_BASE_URL: z.string().min(1),
    DATABASE_CREDENTIALS_ENCRYPTION_KEY: z.string().min(1),
    NESTJS_OBSERVE_APP_KEY: z.string().optional(),
    NESTJS_OBSERVE_APP_SECRET: z.string().optional(),
    NESTJS_OBSERVE_SERVICE_ID: z.string().optional(),
    // OAUTH PROVIDER (optional). Setting MCP_RESOURCE_URL or API_RESOURCE_URL
    // turns the API into an OAuth authorization server. MCP_RESOURCE_URL is the
    // separate MCP app; API_RESOURCE_URL lets external apps call this API.
    MCP_RESOURCE_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    MCP_INTERNAL_API_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(32).optional(),
    ),
    API_RESOURCE_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    WEBAPP_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
  })
  .loose()
  .superRefine((environment, context) => {
    const required: [keyof typeof environment, string][] = [];
    if (environment.MCP_RESOURCE_URL) {
      required.push(
        ['MCP_INTERNAL_API_KEY', 'MCP_RESOURCE_URL'],
        ['WEBAPP_URL', 'MCP_RESOURCE_URL'],
      );
    }
    if (environment.API_RESOURCE_URL) {
      required.push(['WEBAPP_URL', 'API_RESOURCE_URL']);
    }

    const reported = new Set<string>();
    for (const [key, reason] of required) {
      if (!environment[key] && !reported.has(key)) {
        reported.add(key);
        context.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when ${reason} is set`,
        });
      }
    }

    for (const key of ['MCP_RESOURCE_URL', 'API_RESOURCE_URL'] as const) {
      // The OAuth provider refuses such a resource identifier (RFC 8707).
      if (environment[key]?.includes('#')) {
        context.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} must not contain a fragment`,
        });
      }
    }
    if (
      environment.MCP_RESOURCE_URL &&
      environment.API_RESOURCE_URL &&
      isSameUrl(environment.MCP_RESOURCE_URL, environment.API_RESOURCE_URL)
    ) {
      // One identifier can only have one set of scopes and token lifetimes.
      context.addIssue({
        code: 'custom',
        path: ['API_RESOURCE_URL'],
        message: 'API_RESOURCE_URL must differ from MCP_RESOURCE_URL',
      });
    }
  });

const isLocalUrl = (url: string): boolean =>
  URL.canParse(url) &&
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(url).hostname);

/**
 * The webapp URL for links in emails. A local one next to a public API is the
 * sample file's, left as it was, and would not work for anyone.
 */
export const getEmailWebappUrl = ({
  WEBAPP_URL,
  BETTER_AUTH_BASE_URL,
}: Pick<
  z.infer<typeof environmentSchema>,
  'WEBAPP_URL' | 'BETTER_AUTH_BASE_URL'
>): string | undefined => {
  if (
    !WEBAPP_URL ||
    (isLocalUrl(WEBAPP_URL) && !isLocalUrl(BETTER_AUTH_BASE_URL))
  ) {
    return undefined;
  }
  return trimTrailingSlashes(WEBAPP_URL);
};

/** Compares normalised URLs, so `https://a.com` equals `https://a.com/`. */
const isSameUrl = (a: string, b: string): boolean =>
  URL.canParse(a) && URL.canParse(b) && new URL(a).href === new URL(b).href;

export type EnvironmentConfig = z.output<typeof environmentSchema>;

export const parseEnvironment = (
  environment: NodeJS.ProcessEnv,
): EnvironmentConfig => environmentSchema.parse(environment);

export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  ssl: boolean;
}

export interface LoggingConfig {
  level: string;
}

export interface SocialProviderConfig {
  clientId: string;
  clientSecret: string;
}

export interface AuthConfig {
  secret: string;
  baseUrl: string;
  allowedOrigins: string[];
  socialProviders?: {
    google?: SocialProviderConfig;
  };
  /** Present only when the OAuth authorization server is enabled. */
  oauth?: OAuthProviderConfig;
}

/**
 * The OAuth authorization server is enabled when at least one protected
 * resource is configured. Access tokens are audience-bound to one of them.
 */
export interface OAuthProviderConfig {
  /** Webapp origin that hosts the OAuth login and consent pages. */
  webappUrl: string;
  /** Canonical URL of the separate MCP app's endpoint. */
  mcpResourceUrl?: string;
  /** Canonical URL of this API, for external apps that call it directly. */
  apiResourceUrl?: string;
}

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
}

export interface EmailConfig {
  from: string;
  /** Webapp origin for links in emails. Emails leave them out without it. */
  webappUrl?: string;
  smtp: {
    host: string;
    port: number;
    user?: string;
    pass?: string;
    secure: boolean;
  };
}

export interface UserCredentialsConfig {
  encryptionKey: string;
}

export interface NestObserveConfig {
  appKey: string;
  appSecret: string;
  serviceId: string;
  serviceVersion: string;
}

export interface AppConfig {
  environment: string;
  database: DatabaseConfig;
  logging: LoggingConfig;
  auth: AuthConfig;
  redis: RedisConfig;
  email: EmailConfig;
  userCredentials: UserCredentialsConfig;
  observe: NestObserveConfig;
  mcp: {
    /** Shared secret the MCP app sends to the internal data endpoints. */
    internalApiKey?: string;
  };
  decision: {
    allowHttp: boolean;
    privateTargets: string[];
    allowedHosts: string[];
    timeoutMs: number;
    maxQuestions: number;
    requestsPerMinute: number;
  };
}

/** Removes trailing slashes without a backtracking regular expression. */
export const trimTrailingSlashes = (value: string): string => {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') {
    end -= 1;
  }
  return value.slice(0, end);
};

export const buildOAuthProviderConfig = (
  environment: Pick<
    EnvironmentConfig,
    'MCP_RESOURCE_URL' | 'API_RESOURCE_URL' | 'WEBAPP_URL'
  >,
): OAuthProviderConfig | undefined => {
  const { MCP_RESOURCE_URL, API_RESOURCE_URL, WEBAPP_URL } = environment;
  if ((!MCP_RESOURCE_URL && !API_RESOURCE_URL) || !WEBAPP_URL) {
    return undefined;
  }

  return {
    webappUrl: trimTrailingSlashes(WEBAPP_URL),
    mcpResourceUrl: MCP_RESOURCE_URL,
    apiResourceUrl: API_RESOURCE_URL,
  };
};

const configuration = (): AppConfig => {
  const environment = parseEnvironment(process.env);

  return {
    environment: environment.ENVIRONMENT,
    database: {
      host: environment.DATABASE_HOST,
      port: environment.DATABASE_PORT,
      username: environment.DATABASE_USERNAME,
      password: environment.DATABASE_PASSWORD,
      database: environment.DATABASE_NAME,
      ssl: environment.DATABASE_SSL_ENABLED,
    },
    logging: {
      level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
    },
    auth: {
      secret: environment.BETTER_AUTH_SECRET,
      baseUrl: environment.BETTER_AUTH_BASE_URL,
      allowedOrigins: (process.env.ALLOWED_CORS_ORIGINS ?? '').split(','),
      socialProviders: {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID || '',
          clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
        },
      },
      oauth: buildOAuthProviderConfig(environment),
    },
    mcp: {
      internalApiKey: environment.MCP_RESOURCE_URL
        ? environment.MCP_INTERNAL_API_KEY
        : undefined,
    },
    redis: {
      host: environment.REDIS_HOST,
      port: environment.REDIS_PORT,
      password: environment.REDIS_PASSWORD || undefined,
    },
    email: {
      from: process.env.EMAIL_FROM || 'Guallet <noreply@guallet.io>',
      webappUrl: getEmailWebappUrl(environment),
      smtp: {
        host: process.env.SMTP_HOST || '',
        port: Number.parseInt(process.env.SMTP_PORT || '465'),
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
        secure: process.env.SMTP_SECURE !== 'false',
      },
    },
    decision: {
      allowHttp: environment.DECISION_ALLOW_HTTP === 'true',
      privateTargets: environment.DECISION_PRIVATE_TARGETS.split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      allowedHosts: environment.DECISION_ALLOWED_HOSTS.split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      timeoutMs: environment.DECISION_REQUEST_TIMEOUT_MS,
      maxQuestions: environment.DECISION_MAX_QUESTIONS,
      requestsPerMinute: environment.DECISION_REQUESTS_PER_MINUTE,
    },
    userCredentials: {
      encryptionKey: environment.DATABASE_CREDENTIALS_ENCRYPTION_KEY,
    },
    observe: {
      appKey: environment.NESTJS_OBSERVE_APP_KEY ?? '',
      appSecret: environment.NESTJS_OBSERVE_APP_SECRET ?? '',
      serviceId: environment.NESTJS_OBSERVE_SERVICE_ID || 'guallet-api',
      serviceVersion: version,
    },
  };
};

export default configuration;
