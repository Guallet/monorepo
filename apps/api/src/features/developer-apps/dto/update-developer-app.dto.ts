import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  DEVELOPER_APP_MAX_NAME_LENGTH,
  DEVELOPER_APP_MAX_REDIRECT_URIS,
  DEVELOPER_APP_MAX_URL_LENGTH,
  DEVELOPER_APP_NAME,
  DEVELOPER_APP_NAME_MESSAGE,
  DeveloperAppUrlsDto,
} from './developer-app-urls.dto';

/** These may be left out, but not cleared with `null`. */
const isSent = (_object: object, value: unknown) => value !== undefined;

/** Fields to change. An app's type cannot change. */
export class UpdateDeveloperAppDto extends DeveloperAppUrlsDto {
  @ApiProperty({
    description: 'Shown to users on the consent page',
    minLength: 1,
    maxLength: DEVELOPER_APP_MAX_NAME_LENGTH,
    required: false,
  })
  @ValidateIf(isSent)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(DEVELOPER_APP_MAX_NAME_LENGTH)
  @Matches(DEVELOPER_APP_NAME, { message: DEVELOPER_APP_NAME_MESSAGE })
  name?: string;

  @ApiProperty({
    description: 'Replaces every redirect URI',
    type: String,
    isArray: true,
    minItems: 1,
    maxItems: DEVELOPER_APP_MAX_REDIRECT_URIS,
    required: false,
  })
  @ValidateIf(isSent)
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(DEVELOPER_APP_MAX_REDIRECT_URIS)
  @IsString({ each: true })
  @MaxLength(DEVELOPER_APP_MAX_URL_LENGTH, { each: true })
  redirectUris?: string[];
}
