import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { isAPIError } from 'better-auth/api';
import { DataSource, EntityManager } from 'typeorm';
import { API_TOKEN_SCOPES } from 'src/auth/api-scopes';
import { OAuthClientResource } from 'src/auth/entities/oauth-client-resource.entity';
import { OAuthClient } from 'src/auth/entities/oauth-client.entity';
import { serverCallHeaders } from 'src/auth/oauth-server-calls';
import type { AppConfig } from 'src/configuration';
import { withOwnerLock } from 'src/database/owner-lock';

/** Most OAuth apps one user can register. */
export const MAX_DEVELOPER_APPS_PER_USER = 10;

/**
 * `confidential`: a server-side app that keeps a client secret.
 * `public`: a native, desktop or command-line app that cannot keep a secret;
 * it relies on PKCE alone.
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

/**
 * Self-service OAuth apps ("Developer apps"). Better Auth's OAuth provider
 * stores and validates the clients; this service decides which fields a user
 * may set. Every app is linked to the API resource only, may request only the
 * API and OpenID scopes, needs PKCE and always asks for consent.
 *
 * Reads use repositories on the provider's tables, scoped by the owner and the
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
    const clients = await this.ownedApps(this.dataSource.manager, userId)
      .orderBy('client.createdAt', 'DESC')
      .getMany();
    return clients.map(toRecord);
  }

  async findOne(userId: string, clientId: string): Promise<DeveloperAppRecord> {
    const client = await this.ownedApps(this.dataSource.manager, userId)
      .andWhere('client.clientId = :clientId', { clientId })
      .getOne();
    if (!client) {
      throw appNotFound();
    }
    return toRecord(client);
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

    try {
      await this.unlinkMcpResource(headers, created.client_id);
      const record = await this.findOne(userId, created.client_id);
      return { record, clientSecret: created.client_secret ?? null };
    } catch (error) {
      // Never leave an app with more access than intended, or one whose
      // secret nobody has seen.
      await this.discard(headers, created.client_id);
      throw error;
    }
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
          body: {
            client_id: clientId,
            // Also brings an older app up to the API's current scopes.
            update: { ...update, scope: API_TOKEN_SCOPES.join(' ') },
          },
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
    await this.api.adminUnlinkClientResource({
      headers: serverCallHeaders(headers),
      params: { identifier: this.mcpResourceUrl, client_id: clientId },
    });
  }

  /** Deletes an app that could not be set up, without hiding why. */
  private async discard(headers: Headers, clientId: string): Promise<void> {
    try {
      await this.api.deleteOAuthClient({
        headers: serverCallHeaders(headers),
        body: { client_id: clientId },
      });
    } catch (error) {
      this.logger.error(
        `Could not delete the incomplete app ${clientId}`,
        error,
      );
    }
  }

  /** The user's clients that are linked to this API. */
  private ownedApps(manager: EntityManager, userId: string) {
    return manager
      .getRepository(OAuthClient)
      .createQueryBuilder('client')
      .innerJoin(
        OAuthClientResource,
        'link',
        'link.clientId = client.clientId AND link.resourceId = :resourceId',
        { resourceId: this.apiResourceUrl ?? '' },
      )
      .where('client.userId = :userId', { userId });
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
    // Counts the apps the user can see, so apps from an earlier
    // `API_RESOURCE_URL` cannot use up a limit the user cannot free.
    const count = await this.ownedApps(manager, userId).getCount();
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
      if (isAPIError(error) && error.statusCode === 400) {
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

const toRecord = (client: OAuthClient): DeveloperAppRecord => ({
  clientId: client.clientId,
  name: client.name ?? '',
  type: client.tokenEndpointAuthMethod === 'none' ? 'public' : 'confidential',
  redirectUris: client.redirectUris,
  homepageUrl: client.uri || null,
  privacyPolicyUrl: client.policy || null,
  termsUrl: client.tos || null,
  createdAt: client.createdAt ?? new Date(0),
  updatedAt: client.updatedAt ?? client.createdAt ?? new Date(0),
});
