import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Better Auth OAuth 2.1 provider schema used by the MCP authorization server
 * (`jwt`, `@better-auth/mcp` and `@better-auth/cimd` plugins). Generated with
 * the Better Auth CLI against a database at the previous migration.
 */
export class AddMcpOAuthProvider1797500000000 implements MigrationInterface {
  name = 'AddMcpOAuthProvider1797500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "jwks" ("id" text not null primary key, "publicKey" text not null, "privateKey" text not null, "createdAt" timestamptz not null, "expiresAt" timestamptz, "alg" text, "crv" text)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthClient" ("id" text not null primary key, "clientId" text not null unique, "clientSecret" text, "clientDiscoveryId" text, "disabled" boolean, "skipConsent" boolean, "enableEndSession" boolean, "subjectType" text, "scopes" jsonb, "clientCredentialsScopes" jsonb, "userId" text references "users" ("id") on delete cascade, "createdAt" timestamptz, "updatedAt" timestamptz, "name" text, "uri" text, "icon" text, "contacts" jsonb, "tos" text, "policy" text, "softwareId" text, "softwareVersion" text, "softwareStatement" text, "redirectUris" jsonb not null, "postLogoutRedirectUris" jsonb, "backchannelLogoutUri" text, "backchannelLogoutSessionRequired" boolean, "tokenEndpointAuthMethod" text, "applicationType" text, "jwks" text, "jwksUri" text, "grantTypes" jsonb, "responseTypes" jsonb, "requirePKCE" boolean, "dpopBoundAccessTokens" boolean, "referenceId" text, "metadata" jsonb)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthResource" ("id" text not null primary key, "identifier" text not null unique, "name" text not null, "accessTokenTtl" integer, "refreshTokenTtl" integer, "signingAlgorithm" text, "signingKeyId" text, "allowedScopes" jsonb, "customClaims" jsonb, "dpopBoundAccessTokensRequired" boolean, "disabled" boolean, "createdAt" timestamptz, "updatedAt" timestamptz, "policyVersion" integer, "metadata" jsonb)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthClientResource" ("id" text not null primary key, "clientId" text not null references "oauthClient" ("clientId") on delete cascade, "resourceId" text not null references "oauthResource" ("identifier") on delete cascade, "metadata" jsonb, "createdAt" timestamptz)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthRefreshToken" ("id" text not null primary key, "token" text not null unique, "clientId" text not null references "oauthClient" ("clientId") on delete cascade, "sessionId" text references "session" ("id") on delete set null, "userId" text not null references "users" ("id") on delete cascade, "referenceId" text, "authorizationCodeId" text, "resources" jsonb, "requestedUserInfoClaims" jsonb, "expiresAt" timestamptz not null, "createdAt" timestamptz not null, "revoked" timestamptz, "rotatedAt" timestamptz, "rotationReplayResponse" text, "rotationReplayExpiresAt" timestamptz, "authTime" timestamptz, "confirmation" jsonb, "scopes" jsonb not null)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthAccessToken" ("id" text not null primary key, "token" text not null unique, "clientId" text not null references "oauthClient" ("clientId") on delete cascade, "sessionId" text references "session" ("id") on delete set null, "userId" text references "users" ("id") on delete cascade, "referenceId" text, "authorizationCodeId" text, "resources" jsonb, "requestedUserInfoClaims" jsonb, "refreshId" text references "oauthRefreshToken" ("id") on delete cascade, "expiresAt" timestamptz not null, "createdAt" timestamptz not null, "revoked" timestamptz, "confirmation" jsonb, "scopes" jsonb not null)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthConsent" ("id" text not null primary key, "clientId" text not null references "oauthClient" ("clientId") on delete cascade, "userId" text references "users" ("id") on delete cascade, "referenceId" text, "resources" jsonb, "requestedUserInfoClaims" jsonb, "scopes" jsonb not null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null)`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauthClientAssertion" ("id" text not null primary key, "expiresAt" timestamptz not null)`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthClient_userId_idx" on "oauthClient" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthClientResource_clientId_idx" on "oauthClientResource" ("clientId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthClientResource_resourceId_idx" on "oauthClientResource" ("resourceId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthRefreshToken_clientId_idx" on "oauthRefreshToken" ("clientId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthRefreshToken_sessionId_idx" on "oauthRefreshToken" ("sessionId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthRefreshToken_userId_idx" on "oauthRefreshToken" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthRefreshToken_authorizationCodeId_idx" on "oauthRefreshToken" ("authorizationCodeId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthAccessToken_clientId_idx" on "oauthAccessToken" ("clientId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthAccessToken_sessionId_idx" on "oauthAccessToken" ("sessionId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthAccessToken_userId_idx" on "oauthAccessToken" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthAccessToken_authorizationCodeId_idx" on "oauthAccessToken" ("authorizationCodeId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthAccessToken_refreshId_idx" on "oauthAccessToken" ("refreshId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthConsent_clientId_idx" on "oauthConsent" ("clientId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "oauthConsent_userId_idx" on "oauthConsent" ("userId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "oauthClientAssertion"`);
    await queryRunner.query(`DROP TABLE "oauthConsent"`);
    await queryRunner.query(`DROP TABLE "oauthAccessToken"`);
    await queryRunner.query(`DROP TABLE "oauthRefreshToken"`);
    await queryRunner.query(`DROP TABLE "oauthClientResource"`);
    await queryRunner.query(`DROP TABLE "oauthResource"`);
    await queryRunner.query(`DROP TABLE "oauthClient"`);
    await queryRunner.query(`DROP TABLE "jwks"`);
  }
}
