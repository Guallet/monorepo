import { ApiProperty } from '@nestjs/swagger';
import type {
  DeveloperAppRecord,
  DeveloperAppType,
} from '../developer-apps.service';
import { DEVELOPER_APP_TYPES } from './create-developer-app.dto';

/** Whether users can register apps on this server. */
export class DeveloperAppsSettingsDto {
  @ApiProperty({ description: 'False when external apps are not enabled' })
  enabled: boolean;
}

/** An OAuth app the user registered, without its secret. */
export class DeveloperAppDto {
  @ApiProperty({ description: 'The OAuth client ID' })
  clientId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: DEVELOPER_APP_TYPES })
  type: DeveloperAppType;

  @ApiProperty({ type: String, isArray: true })
  redirectUris: string[];

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  homepageUrl: string | null;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  privacyPolicyUrl: string | null;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  termsUrl: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;

  static fromRecord(record: DeveloperAppRecord): DeveloperAppDto {
    return {
      clientId: record.clientId,
      name: record.name,
      type: record.type,
      redirectUris: record.redirectUris,
      homepageUrl: record.homepageUrl,
      privacyPolicyUrl: record.privacyPolicyUrl,
      termsUrl: record.termsUrl,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }
}

/** A newly registered app. A confidential app's secret is shown only once. */
export class CreatedDeveloperAppDto extends DeveloperAppDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The client secret of a confidential app, null for a public app. It cannot be shown again.',
  })
  clientSecret: string | null;
}

/** A new client secret. The previous one has stopped working. */
export class DeveloperAppSecretDto {
  @ApiProperty({
    description: 'The new client secret. It cannot be shown again.',
  })
  clientSecret: string;
}
