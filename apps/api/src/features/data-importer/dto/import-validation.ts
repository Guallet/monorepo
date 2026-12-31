import { isUUID, ValidateBy, ValidateIf } from 'class-validator';
import { IMPORT_LIMITS } from '../constants/import-limits';
import { JsonNumber, parseJsonKeepingAmounts } from '../utils/json-amounts';
import type { DataImportRequestDto } from './data-import-request.dto';

/**
 * What is wrong with a value, or undefined. It ends a sentence that starts with
 * the property, and never quotes what the user sent.
 */
type FindProblem = (
  value: unknown,
  request: DataImportRequestDto,
) => string | undefined;

/**
 * Checks the whole content of an import before it is queued, and says where the
 * first problem is.
 *
 * These are plain functions because a DTO per row, as `@ValidateNested` needs,
 * is slow with thousands of rows and doesn't support the user's own keys.
 */
export function ImportContent(
  format: DataImportRequestDto['format'],
  findProblem: FindProblem,
  { required = true } = {},
): PropertyDecorator {
  const isMissing = (value: unknown) => value === undefined || value === null;
  const find: FindProblem = (value, request) =>
    isMissing(value)
      ? `is required for ${format} imports`
      : findProblem(value, request);

  const condition = ValidateIf(
    (request: DataImportRequestDto, value: unknown) =>
      !isMissing(value) || (required && request.format === format),
  );
  const validation = ValidateBy({
    name: 'importContent',
    validator: {
      validate: (value, args) =>
        find(value, args!.object as DataImportRequestDto) === undefined,
      defaultMessage: (args) =>
        `${args!.property} ${find(args!.value, args!.object as DataImportRequestDto)}`,
    },
  });
  return (target, property) => {
    condition(target, property);
    validation(target, property);
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTooLong = (value: unknown) =>
  typeof value === 'string' && value.length > IMPORT_LIMITS.textLength;

const TOO_LONG = `longer than ${IMPORT_LIMITS.textLength} characters`;

function findRowCountProblem(count: number): string | undefined {
  if (count === 0) return 'has no transactions';
  if (count > IMPORT_LIMITS.rows) {
    return `has more than ${IMPORT_LIMITS.rows} transactions`;
  }
  return undefined;
}

export const findCsvDataProblem: FindProblem = (rows) => {
  if (!Array.isArray(rows)) return 'must be a list of rows';
  const problem = findRowCountProblem(rows.length);
  if (problem) return problem;

  for (const [index, row] of (rows as unknown[]).entries()) {
    const name = `row ${index + 1}`;
    if (!isRecord(row)) return `${name} must be an object`;
    const cells = Object.entries(row);
    if (cells.length > IMPORT_LIMITS.columns) {
      return `${name} has more than ${IMPORT_LIMITS.columns} columns`;
    }
    for (const [column, value] of cells) {
      if (typeof value === 'object' && value !== null) {
        return `${name} has a list or an object in a cell`;
      }
      if (isTooLong(column) || isTooLong(value)) {
        return `${name} has a cell or a column name ${TOO_LONG}`;
      }
    }
  }
  return undefined;
};

const REQUIRED_COLUMNS = ['date', 'amount'];
const OPTIONAL_COLUMNS = ['account', 'description', 'notes', 'category'];

export const findFieldMappingsProblem: FindProblem = (
  mappings,
  { csvData },
) => {
  if (!isRecord(mappings)) return 'must be an object';

  for (const field of [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]) {
    const column = mappings[field] ?? '';
    if (typeof column !== 'string') return `${field} must be text`;
    if (isTooLong(column)) return `${field} is ${TOO_LONG}`;
  }
  // Without any, csvData reports its own problem.
  const rows = Array.isArray(csvData) ? csvData.filter(isRecord) : [];
  for (const field of REQUIRED_COLUMNS) {
    const column = mappings[field];
    if (typeof column !== 'string' || !column) {
      return `needs the column of the ${field}`;
    }
    const exists =
      rows.length === 0 ||
      rows.some((row) => Object.keys(row).includes(column));
    if (!exists) return `has a column for the ${field} that is not in csvData`;
  }
  return undefined;
};

const findMappingsProblem = (
  mappings: unknown,
  findMappingProblem: (
    mapping: Record<string, unknown>,
  ) => string | undefined = () => undefined,
): string | undefined => {
  if (!isRecord(mappings)) return 'must be an object';
  const entries = Object.entries(mappings);
  if (entries.length > IMPORT_LIMITS.mappings) {
    return `has more than ${IMPORT_LIMITS.mappings} mappings`;
  }

  for (const [index, [key, mapping]] of entries.entries()) {
    const name = `mapping ${index + 1}`;
    if (!isRecord(mapping)) return `${name} must be an object`;
    const { id, name: label, shouldCreate } = mapping;
    if (isTooLong(key) || isTooLong(label)) return `${name} is ${TOO_LONG}`;
    if (id !== undefined && id !== null && !isUUID(id)) {
      return `${name} must have a UUID as its id`;
    }
    if (typeof label !== 'string') return `${name} must have a name`;
    if (typeof shouldCreate !== 'boolean') {
      return `${name} must have shouldCreate as true or false`;
    }
    if (!id && shouldCreate && !label.trim()) {
      return `${name} needs a name to create it`;
    }
    const problem = findMappingProblem(mapping);
    if (problem) return `${name} ${problem}`;
  }
  return undefined;
};

export const findAccountMappingsProblem: FindProblem = (mappings) =>
  isRecord(mappings) && Object.keys(mappings).length === 0
    ? 'needs at least one account'
    : findMappingsProblem(mappings, ({ id, shouldCreate }) =>
        id || shouldCreate ? undefined : 'needs an id, or shouldCreate',
      );

/** A category without an id that isn't created leaves its rows without one. */
export const findCategoryMappingsProblem: FindProblem = (mappings) =>
  findMappingsProblem(mappings);

/**
 * Only the structure: a statement with some bad dates or amounts still imports
 * the rest, and counts those as failed.
 */
export const findOfeContentProblem: FindProblem = (content) => {
  if (typeof content !== 'string') return 'must be text';
  const opened = content.match(/<STMTTRN>/gi)?.length ?? 0;
  const problem = findRowCountProblem(opened);
  if (problem) return problem;
  if (opened !== content.match(/<\/STMTTRN>/gi)?.length) {
    return 'has a transaction without an end';
  }
  return content.split(/[<\r\n]/).some(isTooLong)
    ? `has a value ${TOO_LONG}`
    : undefined;
};

const JSON_TEXT_FIELDS = [
  'description',
  'notes',
  'account',
  'currency',
  'category',
];

export const findJsonContentProblem: FindProblem = (content) => {
  if (typeof content !== 'string') return 'must be text';
  let transactions: unknown;
  try {
    transactions = parseJsonKeepingAmounts(content);
  } catch {
    return 'is not valid JSON';
  }
  if (!Array.isArray(transactions)) return 'must be a list of transactions';
  const problem = findRowCountProblem(transactions.length);
  if (problem) return problem;

  for (const [index, transaction] of (transactions as unknown[]).entries()) {
    const name = `transaction ${index + 1}`;
    if (!isRecord(transaction)) return `${name} must be an object`;
    const { date, amount } = transaction;
    if (typeof date !== 'string') return `${name} must have a date as text`;
    if (typeof amount !== 'string' && !(amount instanceof JsonNumber)) {
      return `${name} must have an amount as a number or text`;
    }
    for (const field of JSON_TEXT_FIELDS) {
      const value = transaction[field] ?? '';
      if (typeof value !== 'string') {
        return `${name} must have its ${field} as text`;
      }
    }
    if (Object.values(transaction).some(isTooLong)) {
      return `${name} has a value ${TOO_LONG}`;
    }
  }
  return undefined;
};
