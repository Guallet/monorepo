import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsUrl } from 'class-validator';

export class CreateInstitutionRequest {
  @ApiProperty({ description: 'The name of the institution' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    type: String,
    format: 'uri',
    required: false,
    description: 'The logo URL for the institution',
    nullable: true,
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  image_src?: string | null;

  @ApiProperty({
    type: String,
    required: false,
    description: 'A country where the institution operates',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  country?: string | null;

  constructor(props: CreateInstitutionRequest) {
    Object.assign(this, props);
  }
}
