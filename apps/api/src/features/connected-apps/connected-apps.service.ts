import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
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

interface ConsentRow {
  clientId: string;
  scopes: string[] | null;
  resources: string[] | null;
  createdAt: Date;
  updatedAt: Date;
  name: string | null;
  uri: string | null;
  redirectUris: string[] | null;
  ownerName: string | null;
  lastUsedAt: Date | null;
}

interface AppInfoRow {
  clientId: string;
  name: string | null;
  uri: string | null;
  policy: string | null;
  tos: string | null;
  userId: string | null;
  ownerName: string | null;
}

/**
 * Apps the user has allowed to access their data: Developer apps and MCP
 * clients alike. Better Auth's OAuth provider keeps one consent per client,
 * user and resource set; they are listed and revoked per app.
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
    const rows: ConsentRow[] = await this.dataSource.query(
      `SELECT c."clientId", c."scopes", c."resources", c."createdAt",
              c."updatedAt", cl."name", cl."uri", cl."redirectUris",
              owner."name" AS "ownerName", usage."last_used_at" AS "lastUsedAt"
         FROM "oauthConsent" c
         JOIN "oauthClient" cl ON cl."clientId" = c."clientId"
         LEFT JOIN "users" owner ON owner."id" = cl."userId"
         LEFT JOIN "oauth_app_usage" usage
           ON usage."user_id" = c."userId" AND usage."client_id" = c."clientId"
        WHERE c."userId" = $1
        ORDER BY c."createdAt" DESC`,
      [userId],
    );

    const apps = new Map<string, ConnectedAppRecord>();
    for (const row of rows) {
      const app = apps.get(row.clientId) ?? this.newApp(row);
      app.scopes = union(app.scopes, row.scopes ?? []);
      app.resources = union(
        app.resources,
        (row.resources ?? []).flatMap((identifier) => {
          const kind = this.resourceKinds.get(identifier);
          return kind ? [kind] : [];
        }),
      );
      app.grantedAt = minDate(app.grantedAt, new Date(row.createdAt));
      app.updatedAt = maxDate(app.updatedAt, new Date(row.updatedAt));
      apps.set(row.clientId, app);
    }
    return [...apps.values()];
  }

  /**
   * Disconnects an app: deletes the user's consents for it, revokes its
   * tokens and forgets when it was last used. Access tokens stop working at once too, because the API
   * and the MCP server check the consent on every request.
   */
  async revoke(userId: string, clientId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const [, deleted]: [unknown, number] = await manager.query(
        `DELETE FROM "oauthConsent" WHERE "userId" = $1 AND "clientId" = $2`,
        [userId, clientId],
      );
      if (!deleted) {
        throw new NotFoundException('Connected app not found');
      }
      await manager.query(
        `UPDATE "oauthRefreshToken" SET "revoked" = now()
          WHERE "userId" = $1 AND "clientId" = $2 AND "revoked" IS NULL`,
        [userId, clientId],
      );
      await manager.query(
        `UPDATE "oauthAccessToken" SET "revoked" = now()
          WHERE "userId" = $1 AND "clientId" = $2 AND "revoked" IS NULL`,
        [userId, clientId],
      );
      await manager.query(
        `DELETE FROM "oauth_app_usage" WHERE "user_id" = $1 AND "client_id" = $2`,
        [userId, clientId],
      );
    });
  }

  /** What the consent page shows about the app asking for access. */
  async findAppInfo(clientId: string): Promise<OAuthAppInfoRecord> {
    const rows: AppInfoRow[] = await this.dataSource.query(
      `SELECT cl."clientId", cl."name", cl."uri", cl."policy", cl."tos",
              cl."userId", owner."name" AS "ownerName"
         FROM "oauthClient" cl
         LEFT JOIN "users" owner ON owner."id" = cl."userId"
        WHERE cl."clientId" = $1 AND cl."disabled" IS NOT TRUE`,
      [clientId],
    );
    if (rows.length === 0) {
      throw new NotFoundException('App not found');
    }
    const row = rows[0];
    return {
      clientId: row.clientId,
      name: row.name ?? '',
      homepageUrl: row.uri || null,
      privacyPolicyUrl: row.policy || null,
      termsUrl: row.tos || null,
      createdBy: row.userId ? row.ownerName || null : null,
      userRegistered: Boolean(row.userId),
    };
  }

  private newApp(row: ConsentRow): ConnectedAppRecord {
    return {
      clientId: row.clientId,
      name: row.name ?? '',
      homepageUrl: row.uri || null,
      redirectHosts: redirectHosts(row.redirectUris ?? []),
      createdBy: row.ownerName || null,
      scopes: [],
      resources: [],
      grantedAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      lastUsedAt: row.lastUsedAt ? new Date(row.lastUsedAt) : null,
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
