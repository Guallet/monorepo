import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type {
  ConnectedAppRecord,
  ConnectedAppResource,
  OAuthAppInfoRecord,
} from '../connected-apps.service';

const RESOURCES: ConnectedAppResource[] = ['api', 'mcp'];

export class ClientIdQueryDto {
  @ApiProperty({
    description: "The app's OAuth client ID, which can be a URL",
    maxLength: 2048,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  clientId: string;
}

/** An app the user allowed to access their data. */
export class ConnectedAppDto {
  @ApiProperty({ description: "The app's OAuth client ID" })
  clientId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  homepageUrl: string | null;

  @ApiProperty({
    type: String,
    isArray: true,
    description: 'Where the app sends users back to',
  })
  redirectHosts: string[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Display name of the user who registered the app, if any',
  })
  createdBy: string | null;

  @ApiProperty({ type: String, isArray: true, description: 'Granted scopes' })
  scopes: string[];

  @ApiProperty({
    enum: RESOURCES,
    isArray: true,
    description: 'api: this API. mcp: the read-only MCP server.',
  })
  resources: ConnectedAppResource[];

  @ApiProperty({ format: 'date-time' })
  grantedAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'When the app last used this access, accurate to about five minutes. Null if it has not used it since it was connected.',
  })
  lastUsedAt: string | null;

  static fromRecord(record: ConnectedAppRecord): ConnectedAppDto {
    return {
      ...record,
      grantedAt: record.grantedAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
    };
  }
}

/** What the consent page shows about the app asking for access. */
export class OAuthAppInfoDto {
  @ApiProperty()
  clientId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  homepageUrl: string | null;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  privacyPolicyUrl: string | null;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  termsUrl: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Display name of the user who registered the app in Developer apps',
  })
  createdBy: string | null;

  @ApiProperty({
    description:
      'Registered by a Guallet user (Developer apps). Such apps are not reviewed by Guallet.',
  })
  userRegistered: boolean;

  static fromRecord(record: OAuthAppInfoRecord): OAuthAppInfoDto {
    return { ...record };
  }
}
