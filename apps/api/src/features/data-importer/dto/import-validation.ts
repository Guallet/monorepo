import { isUUID, ValidateBy, ValidateIf } from 'class-validator';
import { IMPORT_LIMITS } from '../constants/import-limits';
import {
  DEFAULT_ACCOUNT_KEY,
  getAccountKey,
  hasAmbiguousDefaultAccount,
} from '../utils/csv-account';
import { JsonNumber, parseJsonKeepingAmounts } from '../utils/json-amounts';
import type { CsvRowData } from './csv-import-request.dto';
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

const isTooLong = (value: unknown) => {
  const text = value instanceof JsonNumber ? value.source : value;
  return typeof text === 'string' && text.length > IMPORT_LIMITS.textLength;
};

const TOO_LONG = `longer than ${IMPORT_LIMITS.textLength} characters`;

function findRowCountProblem(count: number): string | undefined {
  if (count === 0) return 'has no transactions';
  if (count > IMPORT_LIMITS.rows) {
    return `has more than ${IMPORT_LIMITS.rows} transactions`;
  }
  return undefined;
}

function findCsvRowProblem(row: unknown): string | undefined {
  if (!isRecord(row)) return 'must be an object';
  const cells = Object.entries(row);
  if (cells.length > IMPORT_LIMITS.columns) {
    return `has more than ${IMPORT_LIMITS.columns} columns`;
  }
  for (const [column, value] of cells) {
    if (typeof value === 'object' && value !== null) {
      return 'has a list or an object in a cell';
    }
    if (isTooLong(column) || isTooLong(value)) {
      return `has a cell or a column name ${TOO_LONG}`;
    }
  }
  return undefined;
}

/** The first problem of a list, after the position of the item that has it. */
function findItemProblem<T>(
  name: string,
  items: T[],
  findProblem: (item: T) => string | undefined,
): string | undefined {
  for (const [index, item] of items.entries()) {
    const problem = findProblem(item);
    if (problem) return `${name} ${index + 1} ${problem}`;
  }
  return undefined;
}

export const findCsvDataProblem: FindProblem = (rows) => {
  if (!Array.isArray(rows)) return 'must be a list of rows';
  return (
    findRowCountProblem(rows.length) ??
    findItemProblem('row', rows as unknown[], findCsvRowProblem)
  );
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

function findMappingProblem([key, mapping]: [string, unknown]):
  | string
  | undefined {
  if (!isRecord(mapping)) return 'must be an object';
  const { id, name, shouldCreate } = mapping;
  if (isTooLong(key) || isTooLong(name)) return `is ${TOO_LONG}`;
  if (id !== undefined && id !== null && !isUUID(id)) {
    return 'must have a UUID as its id';
  }
  if (typeof name !== 'string') return 'must have a name';
  if (typeof shouldCreate !== 'boolean') {
    return 'must have shouldCreate as true or false';
  }
  if (!id && shouldCreate && !name.trim()) return 'needs a name to create it';
  return undefined;
}

const findMappingsProblem = (
  mappings: unknown,
  findOtherProblem: (
    mapping: Record<string, unknown>,
  ) => string | undefined = () => undefined,
): string | undefined => {
  if (!isRecord(mappings)) return 'must be an object';
  const entries = Object.entries(mappings);
  if (entries.length > IMPORT_LIMITS.mappings) {
    return `has more than ${IMPORT_LIMITS.mappings} mappings`;
  }

  return findItemProblem(
    'mapping',
    entries,
    (entry) =>
      findMappingProblem(entry) ??
      findOtherProblem(entry[1] as Record<string, unknown>),
  );
};

/**
 * Every row needs one account: without it the import would leave the row out,
 * or put it in the account of other rows.
 */
function findRowAccountProblem(
  mappings: Record<string, unknown>,
  { csvData, fieldMappings }: DataImportRequestDto,
): string | undefined {
  // Without these, their own properties report the problem.
  if (!Array.isArray(csvData) || !isRecord(fieldMappings)) return undefined;
  const { account } = fieldMappings;
  const column = typeof account === 'string' ? account : '';
  const rows = csvData.filter((row: unknown) => isRecord(row));
  if (hasAmbiguousDefaultAccount(rows, column)) {
    return `can't tell rows without an account from the account "${DEFAULT_ACCOUNT_KEY}". Rename that account in the file`;
  }
  const keys = new Set(Object.keys(mappings));
  const index = csvData.findIndex(
    (row: unknown) =>
      isRecord(row) && !keys.has(getAccountKey(row as CsvRowData, column)),
  );
  if (index === -1) return undefined;
  return getAccountKey(csvData[index], column) === DEFAULT_ACCOUNT_KEY
    ? `needs "${DEFAULT_ACCOUNT_KEY}", because row ${index + 1} has no account`
    : `has no mapping for the account of row ${index + 1}`;
}

export const findAccountMappingsProblem: FindProblem = (mappings, request) => {
  if (!isRecord(mappings)) return 'must be an object';
  if (Object.keys(mappings).length === 0) return 'needs at least one account';
  return (
    findMappingsProblem(mappings, ({ id, shouldCreate }) =>
      id || shouldCreate ? undefined : 'needs an id, or shouldCreate',
    ) ?? findRowAccountProblem(mappings, request)
  );
};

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
  const tags = content.match(/<\/?STMTTRN>/gi) ?? [];
  const inPairs = tags.every(
    (tag, index) => tag.startsWith('</') === (index % 2 === 1),
  );
  if (tags.length % 2 === 1 || !inPairs) {
    return 'has a transaction without a start or an end';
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

function findJsonTransactionProblem(transaction: unknown): string | undefined {
  if (!isRecord(transaction)) return 'must be an object';
  const { date, amount } = transaction;
  if (typeof date !== 'string') return 'must have a date as text';
  if (typeof amount !== 'string' && !(amount instanceof JsonNumber)) {
    return 'must have an amount as a number or text';
  }
  const field = JSON_TEXT_FIELDS.find(
    (name) => typeof (transaction[name] ?? '') !== 'string',
  );
  if (field) return `must have its ${field} as text`;
  return Object.values(transaction).some(isTooLong)
    ? `has a value ${TOO_LONG}`
    : undefined;
}

export const findJsonContentProblem: FindProblem = (content) => {
  if (typeof content !== 'string') return 'must be text';
  let transactions: unknown;
  try {
    transactions = parseJsonKeepingAmounts(content);
  } catch {
    return 'is not valid JSON';
  }
  if (!Array.isArray(transactions)) return 'must be a list of transactions';
  return (
    findRowCountProblem(transactions.length) ??
    findItemProblem(
      'transaction',
      transactions as unknown[],
      findJsonTransactionProblem,
    )
  );
};
