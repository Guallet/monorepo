import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { User } from '../entities/user.entity';
import { UpperCaseCurrency } from 'src/utils/currency-code';
import {
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from 'src/utils/language';

/** Allowed date format values for user settings */
export const ALLOWED_DATE_FORMATS = [
  'MM/DD/YYYY',
  'DD/MM/YYYY',
  'YYYY/MM/DD',
] as const;

export class UserCurrenciesSettingsRequestDto {
  @ApiProperty({ required: false, minLength: 3, maxLength: 3 })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  @UpperCaseCurrency()
  default_currency?: string;

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Length(3, 3, { each: true })
  @UpperCaseCurrency()
  preferred_currencies?: string[];
}

export class UserCurrenciesSettingsDto {
  @ApiProperty({ type: String, nullable: true, minLength: 3, maxLength: 3 })
  default_currency: string | null;

  @ApiProperty({ type: [String] })
  preferred_currencies: string[];
}

export class UserSettingsRequest {
  @ApiProperty({
    required: false,
    type: () => UserCurrenciesSettingsRequestDto,
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => UserCurrenciesSettingsRequestDto)
  currencies?: UserCurrenciesSettingsRequestDto;

  @ApiProperty({ required: false, enum: ALLOWED_DATE_FORMATS })
  @IsOptional()
  @IsString()
  @IsIn(ALLOWED_DATE_FORMATS)
  date_format?: string;

  @ApiProperty({
    required: false,
    type: String,
    enum: SUPPORTED_LANGUAGES,
    description: 'Language of the emails sent to the user',
  })
  @IsOptional()
  @IsIn(SUPPORTED_LANGUAGES)
  language?: SupportedLanguage;

  @ApiProperty({
    required: false,
    type: String,
    enum: SUPPORTED_LANGUAGES,
    description: 'Saved as the language only if the user has none yet',
  })
  @IsOptional()
  @IsIn(SUPPORTED_LANGUAGES)
  initial_language?: SupportedLanguage;
}

export class UserSettingsDto {
  @ApiProperty({ type: () => UserCurrenciesSettingsDto })
  currencies: UserCurrenciesSettingsDto;

  @ApiProperty({ required: false, enum: ALLOWED_DATE_FORMATS, nullable: true })
  date_format?: string | null;

  @ApiProperty({
    type: String,
    enum: SUPPORTED_LANGUAGES,
    nullable: true,
    description:
      'Language of the emails sent to the user. Null until one is saved',
  })
  language: SupportedLanguage | null;

  static fromDomain(domain: User): UserSettingsDto {
    return {
      currencies: {
        default_currency: domain.default_currency,
        preferred_currencies: domain.preferred_currencies ?? [],
      },
      date_format: domain.date_format ?? null,
      language: domain.language ?? null,
    };
  }
}
