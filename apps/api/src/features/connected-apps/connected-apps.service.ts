import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, In } from 'typeorm';
import { OAuthClientResource } from 'src/auth/entities/oauth-client-resource.entity';
import { OAuthAppUsage } from 'src/auth/entities/oauth-app-usage.entity';
import { OAuthClient } from 'src/auth/entities/oauth-client.entity';
import { OAuthConsent } from 'src/auth/entities/oauth-consent.entity';
import {
  OAuthAccessToken,
  OAuthRefreshToken,
} from 'src/auth/entities/oauth-token.entities';
import type { AppConfig } from 'src/configuration';

/** Which of this server's protected resources a consent covers. */
export type ConnectedAppResource = 'api' | 'mcp';

export interface ConnectedAppRecord {
  clientId: string;
  name: string;
  homepageUrl: string | null;
  redirectHosts: string[];
  /** Display name of the user who registered the app, if a user did. */
  createdBy: string | null;
  scopes: string[];
  resources: ConnectedAppResource[];
  grantedAt: Date;
  updatedAt: Date;
  /** When the app last used the user's access; null if it never has. */
  lastUsedAt: Date | null;
}

export interface OAuthAppInfoRecord {
  clientId: string;
  name: string;
  homepageUrl: string | null;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  /**
   * Display name of the user who registered the app through Developer apps.
   * Null for apps that registered themselves, such as MCP clients.
   */
  createdBy: string | null;
  /** Registered by a user (Developer apps), not by the server's operator. */
  userRegistered: boolean;
}

/**
 * Apps the user has allowed to access their data: Developer apps and MCP
 * clients alike. Better Auth's OAuth provider widens one consent per client
 * and user, but the table does not enforce that, so they are merged per app.
 */
@Injectable()
export class ConnectedAppsService {
  private readonly resourceKinds = new Map<string, ConnectedAppResource>();

  constructor(
    private readonly dataSource: DataSource,
    configService: ConfigService<AppConfig>,
  ) {
    const oauth = configService.get('auth', { infer: true })?.oauth;
    if (oauth?.apiResourceUrl) {
      this.resourceKinds.set(oauth.apiResourceUrl, 'api');
    }
    if (oauth?.mcpResourceUrl) {
      this.resourceKinds.set(oauth.mcpResourceUrl, 'mcp');
    }
  }

  async findAll(userId: string): Promise<ConnectedAppRecord[]> {
    const consents = await this.dataSource
      .getRepository(OAuthConsent)
      .createQueryBuilder('consent')
      .innerJoinAndSelect('consent.client', 'client')
      .leftJoin('client.user', 'owner')
      .addSelect(['owner.id', 'owner.name'])
      .where('consent.userId = :userId', { userId })
      .orderBy('consent.createdAt', 'DESC')
      .getMany();
    const linkedResources = await this.findLinkedResources(
      consents.filter(({ resources }) => !resources?.length),
    );

    const usage = await this.dataSource
      .getRepository(OAuthAppUsage)
      .findBy({ userId });
    const lastUses = new Map(
      usage.map(({ clientId, lastUsedAt }) => [clientId, lastUsedAt]),
    );

    const apps = new Map<string, ConnectedAppRecord>();
    for (const consent of consents) {
      const { clientId } = consent;
      const app = apps.get(clientId) ?? this.newApp(consent);
      app.scopes = union(app.scopes, consent.scopes);
      app.resources = union(
        app.resources,
        this.kindsOf(
          consent.resources?.length
            ? consent.resources
            : (linkedResources.get(clientId) ?? []),
        ),
      );
      app.grantedAt = minDate(app.grantedAt, consent.createdAt);
      app.updatedAt = maxDate(app.updatedAt, consent.updatedAt);
      apps.set(clientId, app);
    }
    for (const app of apps.values()) {
      const lastUsedAt = lastUses.get(app.clientId);
      // A use from before the user connected the app again does not count.
      app.lastUsedAt =
        lastUsedAt && lastUsedAt >= app.grantedAt ? lastUsedAt : null;
    }
    return [...apps.values()];
  }

  /**
   * Disconnects an app: deletes the user's consents for it, its tokens and
   * when it was last used. Access tokens stop working at once too, because the
   * API, its userinfo endpoint and the MCP server check the consent on every
   * request.
   *
   * The tokens are deleted, not marked as revoked: the provider takes the use
   * of a revoked refresh token for theft and then deletes every token of that
   * app and user, including those of a later, legitimate connection.
   */
  async revoke(userId: string, clientId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const app = { userId, clientId };
      const { affected } = await manager
        .getRepository(OAuthConsent)
        .delete(app);
      if (!affected) {
        throw new NotFoundException('Connected app not found');
      }
      await manager.getRepository(OAuthAccessToken).delete(app);
      await manager.getRepository(OAuthRefreshToken).delete(app);
      await manager.getRepository(OAuthAppUsage).delete(app);
    });
  }

  /** What the consent page shows about the app asking for access. */
  async findAppInfo(clientId: string): Promise<OAuthAppInfoRecord> {
    const client = await this.dataSource
      .getRepository(OAuthClient)
      .createQueryBuilder('client')
      .leftJoin('client.user', 'owner')
      .addSelect(['owner.id', 'owner.name'])
      .where('client.clientId = :clientId', { clientId })
      // The column is nullable, and null means enabled.
      .andWhere('client.disabled IS NOT TRUE')
      .getOne();
    if (!client) {
      throw new NotFoundException('App not found');
    }
    return {
      clientId: client.clientId,
      name: client.name ?? '',
      homepageUrl: client.uri || null,
      privacyPolicyUrl: client.policy || null,
      termsUrl: client.tos || null,
      createdBy: client.user?.name || null,
      userRegistered: Boolean(client.userId),
    };
  }

  /**
   * An app that names no resource when it asks for access leaves none on the
   * consent. What it may reach is then what its client is linked to.
   */
  private async findLinkedResources(
    consents: OAuthConsent[],
  ): Promise<Map<string, string[]>> {
    const linked = new Map<string, string[]>();
    if (consents.length === 0) {
      return linked;
    }
    const links = await this.dataSource
      .getRepository(OAuthClientResource)
      .findBy({ clientId: In(consents.map(({ clientId }) => clientId)) });
    for (const { clientId, resourceId } of links) {
      linked.set(clientId, [...(linked.get(clientId) ?? []), resourceId]);
    }
    return linked;
  }

  private kindsOf(identifiers: string[]): ConnectedAppResource[] {
    return identifiers.flatMap((identifier) => {
      const kind = this.resourceKinds.get(identifier);
      return kind ? [kind] : [];
    });
  }

  private newApp({
    client,
    createdAt,
    updatedAt,
  }: OAuthConsent): ConnectedAppRecord {
    return {
      clientId: client.clientId,
      name: client.name ?? '',
      homepageUrl: client.uri || null,
      redirectHosts: redirectHosts(client.redirectUris),
      createdBy: client.user?.name || null,
      scopes: [],
      resources: [],
      grantedAt: createdAt,
      updatedAt,
      lastUsedAt: null,
    };
  }
}

const union = <T>(a: T[], b: T[]): T[] => [...new Set([...a, ...b])];
const minDate = (a: Date, b: Date) => (a < b ? a : b);
const maxDate = (a: Date, b: Date) => (a > b ? a : b);

/** The host of each redirect URI, or scheme and path for custom schemes. */
const redirectHosts = (uris: string[]): string[] =>
  union(
    [],
    uris.flatMap((uri) => {
      try {
        const url = new URL(uri);
        return [url.host || `${url.protocol}${url.pathname}`];
      } catch {
        return [];
      }
    }),
  );
