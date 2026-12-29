import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class UpdateInstitutionRequest {
  @ApiProperty({ required: false, description: 'The name of the institution' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    format: 'uri',
    description: 'The logo URL, or null to remove the logo',
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  image_src?: string | null;

  @ApiProperty({
    required: false,
    description: "A country to add to the institution's countries",
  })
  @IsOptional()
  @IsString()
  country?: string;
}
