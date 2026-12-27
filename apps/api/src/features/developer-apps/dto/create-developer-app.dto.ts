import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { DeveloperAppType } from '../developer-apps.service';
import {
  DEVELOPER_APP_MAX_NAME_LENGTH,
  DEVELOPER_APP_MAX_REDIRECT_URIS,
  DEVELOPER_APP_MAX_URL_LENGTH,
  DEVELOPER_APP_NAME,
  DEVELOPER_APP_NAME_MESSAGE,
  DeveloperAppUrlsDto,
} from './developer-app-urls.dto';

export const DEVELOPER_APP_TYPES: readonly DeveloperAppType[] = [
  'confidential',
  'public',
];

export class CreateDeveloperAppDto extends DeveloperAppUrlsDto {
  @ApiProperty({
    description: 'Shown to users on the consent page',
    minLength: 1,
    maxLength: DEVELOPER_APP_MAX_NAME_LENGTH,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(DEVELOPER_APP_MAX_NAME_LENGTH)
  @Matches(DEVELOPER_APP_NAME, { message: DEVELOPER_APP_NAME_MESSAGE })
  name: string;

  @ApiProperty({
    description:
      'confidential: a server-side app that keeps a client secret. public: a native, desktop or command-line app with no secret, which relies on PKCE.',
    enum: DEVELOPER_APP_TYPES,
  })
  @IsIn(DEVELOPER_APP_TYPES)
  type: DeveloperAppType;

  @ApiProperty({
    description:
      'Where users are sent back after consent; must match exactly. Confidential apps need https. Public apps may also use http://127.0.0.1:<port> or a custom scheme.',
    type: String,
    isArray: true,
    minItems: 1,
    maxItems: DEVELOPER_APP_MAX_REDIRECT_URIS,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(DEVELOPER_APP_MAX_REDIRECT_URIS)
  @IsString({ each: true })
  @MaxLength(DEVELOPER_APP_MAX_URL_LENGTH, { each: true })
  redirectUris: string[];
}
