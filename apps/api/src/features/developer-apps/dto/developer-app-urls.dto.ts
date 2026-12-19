import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUrl, MaxLength, ValidateIf } from 'class-validator';

export const DEVELOPER_APP_MAX_NAME_LENGTH = 64;
export const DEVELOPER_APP_MAX_REDIRECT_URIS = 10;
export const DEVELOPER_APP_MAX_URL_LENGTH = 2048;

const HTTPS_URL = { protocols: ['https'], require_protocol: true };

/**
 * Optional links about an app, shared by the create and update requests.
 * Each must use https; `null` clears it.
 */
export class DeveloperAppUrlsDto {
  @ApiProperty({
    description: "The app's home page. Must use https; null clears it.",
    type: String,
    format: 'uri',
    nullable: true,
    required: false,
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsUrl(HTTPS_URL)
  @MaxLength(DEVELOPER_APP_MAX_URL_LENGTH)
  homepageUrl?: string | null;

  @ApiProperty({
    description: "The app's privacy policy. Must use https; null clears it.",
    type: String,
    format: 'uri',
    nullable: true,
    required: false,
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsUrl(HTTPS_URL)
  @MaxLength(DEVELOPER_APP_MAX_URL_LENGTH)
  privacyPolicyUrl?: string | null;

  @ApiProperty({
    description: "The app's terms of service. Must use https; null clears it.",
    type: String,
    format: 'uri',
    nullable: true,
    required: false,
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsUrl(HTTPS_URL)
  @MaxLength(DEVELOPER_APP_MAX_URL_LENGTH)
  termsUrl?: string | null;
}
