import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  DEVELOPER_APP_MAX_NAME_LENGTH,
  DEVELOPER_APP_MAX_REDIRECT_URIS,
  DEVELOPER_APP_MAX_URL_LENGTH,
  DeveloperAppUrlsDto,
} from './developer-app-urls.dto';

/** Fields to change. An app's type cannot change. */
export class UpdateDeveloperAppDto extends DeveloperAppUrlsDto {
  @ApiProperty({
    description: 'Shown to users on the consent page',
    minLength: 1,
    maxLength: DEVELOPER_APP_MAX_NAME_LENGTH,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(DEVELOPER_APP_MAX_NAME_LENGTH)
  name?: string;

  @ApiProperty({
    description: 'Replaces every redirect URI',
    type: String,
    isArray: true,
    minItems: 1,
    maxItems: DEVELOPER_APP_MAX_REDIRECT_URIS,
    required: false,
  })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(DEVELOPER_APP_MAX_REDIRECT_URIS)
  @IsString({ each: true })
  @MaxLength(DEVELOPER_APP_MAX_URL_LENGTH, { each: true })
  redirectUris?: string[];
}
