import { AMOUNT_FORMATS, type AmountFormat } from 'src/utils/Money';
import { ApiExtraModels, ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsArray,
  IsObject,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  CsvRowData,
  FieldMappings,
  AccountMapping,
  CategoryMapping,
} from './csv-import-request.dto';
import { DataFormat } from '../../data-formats';

/** All formats the import pipeline accepts. Alias of {@link DataFormat}. */
export type ImportFormat = DataFormat;

@ApiExtraModels(FieldMappings, AccountMapping, CategoryMapping)
export class DataImportRequestDto {
  @ApiProperty({
    description: 'Import format',
    enum: ['csv', 'ofe', 'json'],
    example: 'csv',
  })
  @IsEnum(['csv', 'ofe', 'json'] as const)
  format: ImportFormat;

  @ApiProperty({
    required: false,
    enum: AMOUNT_FORMATS,
    description:
      'How amounts written as text separate decimals and thousands, for ' +
      'format=csv and format=json. Without it, amounts that can be read in ' +
      'more than one way, such as "1,234", fail to import',
    example: '1,234.56',
  })
  @IsOptional()
  @IsIn(AMOUNT_FORMATS)
  amountFormat?: AmountFormat;

  // ── CSV-specific fields ─────────────────────────────────────────────

  @ApiProperty({
    required: false,
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: {
        oneOf: [
          { type: 'string', nullable: true },
          { type: 'number' },
          { type: 'boolean' },
        ],
      },
    },
    description: 'Rows of parsed CSV data (required for format=csv)',
  })
  @IsOptional()
  @IsArray()
  csvData?: CsvRowData[];

  @ApiProperty({
    required: false,
    type: () => FieldMappings,
    description: 'Field mappings for CSV columns (required for format=csv)',
  })
  @IsOptional()
  @IsObject()
  fieldMappings?: FieldMappings;

  @ApiProperty({
    required: false,
    type: Object,
    additionalProperties: { $ref: '#/components/schemas/AccountMapping' },
    description: 'Account mappings (required for format=csv)',
  })
  @IsOptional()
  @IsObject()
  accountMappings?: Record<string, AccountMapping>;

  @ApiProperty({
    required: false,
    type: Object,
    additionalProperties: { $ref: '#/components/schemas/CategoryMapping' },
    description: 'Category mappings (required for format=csv)',
  })
  @IsOptional()
  @IsObject()
  categoryMappings?: Record<string, CategoryMapping>;

  // ── OFE-specific fields ─────────────────────────────────────────────

  @ApiProperty({
    required: false,
    description: 'Raw OFE/OFX file content (required for format=ofe)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10 * 1024 * 1024) // 10 MB max
  ofeContent?: string;

  // ── JSON-specific fields ────────────────────────────────────────────

  @ApiProperty({
    required: false,
    description: 'Raw JSON content string (required for format=json)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10 * 1024 * 1024) // 10 MB max
  jsonContent?: string;
}
