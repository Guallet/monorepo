import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import { DataSource, EntityManager } from 'typeorm';
import { API_TOKEN_SCOPES } from 'src/auth/api-scopes';
import { serverCallHeaders } from 'src/auth/oauth-server-calls';
import type { AppConfig } from 'src/configuration';
import { withOwnerLock } from 'src/database/owner-lock';

/** Most OAuth apps one user can register. */
export const MAX_DEVELOPER_APPS_PER_USER = 10;

/**
 * `confidential`: a server-side app that keeps a client secret.
 * `public`: a native, desktop, command-line or browser app that cannot keep
 * a secret; it relies on PKCE alone.
 */
export type DeveloperAppType = 'confidential' | 'public';

export interface DeveloperAppRecord {
  clientId: string;
  name: string;
  type: DeveloperAppType;
  redirectUris: string[];
  homepageUrl: string | null;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeveloperAppFields {
  name: string;
  redirectUris: string[];
  homepageUrl?: string | null;
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
}

export interface CreateDeveloperAppRequest extends DeveloperAppFields {
  type: DeveloperAppType;
}

export type UpdateDeveloperAppRequest = Partial<DeveloperAppFields>;

interface OAuthClientRow {
  clientId: string;
  name: string | null;
  tokenEndpointAuthMethod: string | null;
  redirectUris: string[] | null;
  uri: string | null;
  policy: string | null;
  tos: string | null;
  createdAt: Date;
  updatedAt: Date | null;
}

/** The parts of Better Auth's OAuth provider API this service calls. */
interface OAuthClientApi {
  adminCreateOAuthClient: (input: {
    headers: Headers;
    body: Record<string, unknown>;
  }) => Promise<{ client_id: string; client_secret?: string }>;
  adminUpdateOAuthClient: (input: {
    headers: Headers;
    body: { client_id: string; update: Record<string, unknown> };
  }) => Promise<unknown>;
  adminUnlinkClientResource: (input: {
    headers: Headers;
    params: { identifier: string; client_id: string };
  }) => Promise<unknown>;
  rotateClientSecret: (input: {
    headers: Headers;
    body: { client_id: string };
  }) => Promise<{ client_secret?: string }>;
  deleteOAuthClient: (input: {
    headers: Headers;
    body: { client_id: string };
  }) => Promise<unknown>;
}

const CLIENT_COLUMNS = `c."clientId", c."name", c."tokenEndpointAuthMethod",
       c."redirectUris", c."uri", c."policy", c."tos", c."createdAt",
       c."updatedAt"`;

/**
 * Self-service OAuth apps ("Developer apps"). Better Auth's OAuth provider
 * stores and validates the clients; this service decides which fields a user
 * may set. Every app is linked to the API resource only, may request only the
 * API and OpenID scopes, needs PKCE and always asks for consent.
 *
 * Reads are queries on the provider's tables, scoped by the owner and the
 * API resource. Writes go through `auth.api.*` with the user's session and
 * the server-call marker, which `clientPrivileges` requires.
 */
@Injectable()
export class DeveloperAppsService {
  private readonly logger = new Logger(DeveloperAppsService.name);
  private readonly apiResourceUrl?: string;
  private readonly mcpResourceUrl?: string;

  constructor(
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
    configService: ConfigService<AppConfig>,
  ) {
    const oauth = configService.get('auth', { infer: true })?.oauth;
    this.apiResourceUrl = oauth?.apiResourceUrl;
    this.mcpResourceUrl = oauth?.mcpResourceUrl;
  }

  /** Whether this server lets users register apps for its API. */
  get isEnabled(): boolean {
    return Boolean(this.apiResourceUrl);
  }

  async findAll(userId: string): Promise<DeveloperAppRecord[]> {
    if (!this.apiResourceUrl) {
      return [];
    }
    const rows: OAuthClientRow[] = await this.dataSource.query(
      `SELECT ${CLIENT_COLUMNS}
         FROM "oauthClient" c
         JOIN "oauthClientResource" r ON r."clientId" = c."clientId"
        WHERE c."userId" = $1 AND r."resourceId" = $2
        ORDER BY c."createdAt" DESC`,
      [userId, this.apiResourceUrl],
    );
    return rows.map(toRecord);
  }

  async findOne(userId: string, clientId: string): Promise<DeveloperAppRecord> {
    if (!this.apiResourceUrl) {
      throw appNotFound();
    }
    const rows: OAuthClientRow[] = await this.dataSource.query(
      `SELECT ${CLIENT_COLUMNS}
         FROM "oauthClient" c
         JOIN "oauthClientResource" r ON r."clientId" = c."clientId"
        WHERE c."clientId" = $1 AND c."userId" = $2 AND r."resourceId" = $3`,
      [clientId, userId, this.apiResourceUrl],
    );
    if (rows.length === 0) {
      throw appNotFound();
    }
    return toRecord(rows[0]);
  }

  /**
   * Registers an app. The response holds the client secret of a
   * confidential app; it is stored hashed and cannot be shown again.
   */
  async create(
    userId: string,
    headers: Headers,
    request: CreateDeveloperAppRequest,
  ): Promise<{ record: DeveloperAppRecord; clientSecret: string | null }> {
    const apiResourceUrl = this.requireApiResource();
    const confidential = request.type === 'confidential';
    const createClient = (api: OAuthClientApi) =>
      api.adminCreateOAuthClient({
        headers: serverCallHeaders(headers),
        body: {
          client_name: request.name,
          redirect_uris: request.redirectUris,
          ...optionalUrls(request),
          token_endpoint_auth_method: confidential
            ? 'client_secret_basic'
            : 'none',
          // Native apps may use loopback and custom-scheme redirect URIs;
          // web apps need https.
          application_type: confidential ? 'web' : 'native',
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          scope: API_TOKEN_SCOPES.join(' '),
          resources: [apiResourceUrl],
          require_pkce: true,
          skip_consent: false,
        },
      });
    const created = await withOwnerLock(
      this.dataSource,
      { resource: 'developer-apps', ownerId: userId },
      async (manager) => {
        await this.assertBelowLimit(manager, userId);
        return this.call(createClient);
      },
    );

    await this.unlinkMcpResource(headers, created.client_id);
    const record = await this.findOne(userId, created.client_id);
    return { record, clientSecret: created.client_secret ?? null };
  }

  async update(
    userId: string,
    headers: Headers,
    clientId: string,
    request: UpdateDeveloperAppRequest,
  ): Promise<DeveloperAppRecord> {
    await this.findOne(userId, clientId);
    const update: Record<string, unknown> = {
      ...(request.name !== undefined ? { client_name: request.name } : {}),
      ...(request.redirectUris !== undefined
        ? { redirect_uris: request.redirectUris }
        : {}),
      ...optionalUrls(request),
    };
    if (Object.keys(update).length > 0) {
      await this.call((api) =>
        api.adminUpdateOAuthClient({
          headers: serverCallHeaders(headers),
          body: { client_id: clientId, update },
        }),
      );
    }
    return this.findOne(userId, clientId);
  }

  /** Issues a new secret; the old one stops working at once. */
  async rotateSecret(
    userId: string,
    headers: Headers,
    clientId: string,
  ): Promise<string> {
    const app = await this.findOne(userId, clientId);
    if (app.type !== 'confidential') {
      throw new BadRequestException('Public apps have no client secret');
    }
    const rotated = await this.call((api) =>
      api.rotateClientSecret({
        headers: serverCallHeaders(headers),
        body: { client_id: clientId },
      }),
    );
    if (!rotated.client_secret) {
      throw new BadRequestException('The client secret could not be rotated');
    }
    return rotated.client_secret;
  }

  /** Deletes the app with its tokens and every user's consent. */
  async remove(
    userId: string,
    headers: Headers,
    clientId: string,
  ): Promise<void> {
    await this.findOne(userId, clientId);
    await this.call((api) =>
      api.deleteOAuthClient({
        headers: serverCallHeaders(headers),
        body: { client_id: clientId },
      }),
    );
  }

  /**
   * With the MCP server enabled, the provider links every new client to the
   * MCP resource as well. Developer apps are for the API only.
   */
  private async unlinkMcpResource(
    headers: Headers,
    clientId: string,
  ): Promise<void> {
    if (!this.mcpResourceUrl) {
      return;
    }
    try {
      await this.api.adminUnlinkClientResource({
        headers: serverCallHeaders(headers),
        params: { identifier: this.mcpResourceUrl, client_id: clientId },
      });
    } catch (error) {
      // Never leave an app with more access than intended.
      this.logger.error(
        `Could not unlink app ${clientId} from the MCP resource`,
        error,
      );
      await this.api.deleteOAuthClient({
        headers: serverCallHeaders(headers),
        body: { client_id: clientId },
      });
      throw error;
    }
  }

  private requireApiResource(): string {
    if (!this.apiResourceUrl) {
      throw new BadRequestException(
        'External apps are not enabled on this server',
      );
    }
    return this.apiResourceUrl;
  }

  private async assertBelowLimit(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const [{ count }]: { count: number }[] = await manager.query(
      `SELECT count(*)::int AS "count" FROM "oauthClient" WHERE "userId" = $1`,
      [userId],
    );
    if (count >= MAX_DEVELOPER_APPS_PER_USER) {
      throw new BadRequestException(
        `You can register at most ${MAX_DEVELOPER_APPS_PER_USER} apps. Delete one first.`,
      );
    }
  }

  private get api(): OAuthClientApi {
    return this.authService.instance.api as unknown as OAuthClientApi;
  }

  /** Turns the provider's validation errors into 400s with its message. */
  private async call<T>(fn: (api: OAuthClientApi) => Promise<T>): Promise<T> {
    try {
      return await fn(this.api);
    } catch (error) {
      if (error instanceof APIError && error.statusCode === 400) {
        const body = error.body as
          | { error_description?: string; message?: string }
          | undefined;
        throw new BadRequestException(
          body?.error_description ?? body?.message ?? 'Invalid app details',
        );
      }
      throw error;
    }
  }
}

const appNotFound = () => new NotFoundException('App not found');

/**
 * Optional URLs. `null` clears one: the provider has no way to unset a
 * field, so it is stored empty and read back as `null`.
 */
const optionalUrls = (request: Partial<DeveloperAppFields>) => ({
  ...(request.homepageUrl !== undefined
    ? { client_uri: request.homepageUrl ?? '' }
    : {}),
  ...(request.privacyPolicyUrl !== undefined
    ? { policy_uri: request.privacyPolicyUrl ?? '' }
    : {}),
  ...(request.termsUrl !== undefined
    ? { tos_uri: request.termsUrl ?? '' }
    : {}),
});

const toRecord = (row: OAuthClientRow): DeveloperAppRecord => ({
  clientId: row.clientId,
  name: row.name ?? '',
  type: row.tokenEndpointAuthMethod === 'none' ? 'public' : 'confidential',
  redirectUris: row.redirectUris ?? [],
  homepageUrl: row.uri || null,
  privacyPolicyUrl: row.policy || null,
  termsUrl: row.tos || null,
  createdAt: new Date(row.createdAt),
  updatedAt: new Date(row.updatedAt ?? row.createdAt),
});
