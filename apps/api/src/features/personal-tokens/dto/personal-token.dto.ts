import { ApiProperty } from '@nestjs/swagger';
import { API_SCOPES, type ApiScope } from 'src/auth/api-scopes';
import type { PersonalTokenRecord } from '../personal-tokens.service';

/** A personal access token, without its secret. */
export class PersonalTokenDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({
    description: 'The first characters of the token, to tell tokens apart',
    example: 'gua_pat_AbCd',
  })
  start: string;

  @ApiProperty({ enum: API_SCOPES, isArray: true })
  scopes: ApiScope[];

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the token was last used, if ever',
  })
  lastUsedAt: string | null;

  static fromRecord(record: PersonalTokenRecord): PersonalTokenDto {
    return {
      id: record.id,
      name: record.name,
      start: record.start,
      scopes: record.scopes,
      createdAt: record.createdAt.toISOString(),
      expiresAt: record.expiresAt.toISOString(),
      lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
    };
  }
}

/** A newly created token. `token` is shown once and never stored in clear. */
export class CreatedPersonalTokenDto extends PersonalTokenDto {
  @ApiProperty({
    description:
      'The token. Send it as `Authorization: Bearer <token>`. It cannot be shown again.',
  })
  token: string;
}
