import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { API_SCOPES, type ApiScope } from 'src/auth/api-scopes';
import {
  PERSONAL_TOKEN_EXPIRY_DAYS,
  PERSONAL_TOKEN_MAX_NAME_LENGTH,
  type PersonalTokenExpiryDays,
} from 'src/auth/personal-access-tokens';

export class CreatePersonalTokenDto {
  @ApiProperty({
    description:
      'A name to recognise the token by, such as the script using it',
    minLength: 1,
    maxLength: PERSONAL_TOKEN_MAX_NAME_LENGTH,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(PERSONAL_TOKEN_MAX_NAME_LENGTH)
  name: string;

  @ApiProperty({
    description: 'What the token may do. Endpoints list the scopes they need.',
    enum: API_SCOPES,
    isArray: true,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(API_SCOPES.length)
  @IsIn(API_SCOPES, { each: true })
  scopes: ApiScope[];

  @ApiProperty({
    description: 'Days until the token expires',
    enum: PERSONAL_TOKEN_EXPIRY_DAYS,
  })
  @IsIn(PERSONAL_TOKEN_EXPIRY_DAYS)
  expiresInDays: PersonalTokenExpiryDays;
}
