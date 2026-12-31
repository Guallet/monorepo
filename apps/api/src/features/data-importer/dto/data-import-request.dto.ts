import { AMOUNT_FORMATS, type AmountFormat } from 'src/utils/Money';
import { ApiExtraModels, ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import {
  CsvRowData,
  FieldMappings,
  AccountMapping,
  CategoryMapping,
} from './csv-import-request.dto';
import { DataFormat } from '../../data-formats';
import { IMPORT_LIMITS } from '../constants/import-limits';
import {
  findAccountMappingsProblem,
  findCategoryMappingsProblem,
  findCsvDataProblem,
  findFieldMappingsProblem,
  findJsonContentProblem,
  findOfeContentProblem,
  ImportContent,
} from './import-validation';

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
    minItems: 1,
    maxItems: IMPORT_LIMITS.rows,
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
    description: `Rows of parsed CSV data (required for format=csv). Up to ${IMPORT_LIMITS.columns} columns per row, and ${IMPORT_LIMITS.textLength} characters per cell`,
  })
  @ImportContent('csv', findCsvDataProblem)
  csvData?: CsvRowData[];

  @ApiProperty({
    required: false,
    type: () => FieldMappings,
    description:
      'Column of each field (required for format=csv). Date and amount need one; send an empty text for the others you do not have',
  })
  @ImportContent('csv', findFieldMappingsProblem)
  fieldMappings?: FieldMappings;

  @ApiProperty({
    required: false,
    type: Object,
    additionalProperties: { $ref: '#/components/schemas/AccountMapping' },
    description: `Account of each value in the account column, or of "default" for the rows without one (required for format=csv). Every row needs one. Up to ${IMPORT_LIMITS.mappings}`,
  })
  @ImportContent('csv', findAccountMappingsProblem)
  accountMappings?: Record<string, AccountMapping>;

  @ApiProperty({
    required: false,
    type: Object,
    additionalProperties: { $ref: '#/components/schemas/CategoryMapping' },
    description: `Category of each value in the category column. Up to ${IMPORT_LIMITS.mappings}`,
  })
  @ImportContent('csv', findCategoryMappingsProblem, { required: false })
  categoryMappings?: Record<string, CategoryMapping>;

  // ── OFE-specific fields ─────────────────────────────────────────────

  @ApiProperty({
    required: false,
    description: `Raw OFE/OFX file content (required for format=ofe). Up to ${IMPORT_LIMITS.rows} transactions`,
  })
  @ImportContent('ofe', findOfeContentProblem)
  ofeContent?: string;

  // ── JSON-specific fields ────────────────────────────────────────────

  @ApiProperty({
    required: false,
    description: `JSON text with a list of up to ${IMPORT_LIMITS.rows} transactions (required for format=json). Each has a date and an amount, and optionally a description, notes and a currency`,
  })
  @ImportContent('json', findJsonContentProblem)
  jsonContent?: string;
}
