import {
  ApiError,
  type DataExportRequest,
  type DataExportResponse,
} from '@guallet/api-client';
import type { DateRange } from '@guallet/luna-mobile';

const INVALID_RANGE = 'Choose an end date on or after the start date.';

export type ExportFormat = NonNullable<DataExportRequest['format']>;

export interface ExportSelection {
  accountIds: string[];
  dateRange: DateRange | null;
  format: ExportFormat;
}

/** Copy submitted values so later picker edits cannot change the summary. */
export function snapshotExportSelection(
  selection: ExportSelection,
): ExportSelection {
  return {
    accountIds: [...selection.accountIds],
    dateRange: selection.dateRange
      ? {
          startDate: new Date(selection.dateRange.startDate),
          endDate: new Date(selection.dateRange.endDate),
        }
      : null,
    format: selection.format,
  };
}

/** Format a picked day as the user's local calendar date (YYYY-MM-DD). */
function toLocalCalendarDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildExportRequest(
  selection: ExportSelection,
): DataExportRequest {
  const { accountIds, dateRange, format } = selection;
  if (
    dateRange &&
    (!Number.isFinite(dateRange.startDate.getTime()) ||
      !Number.isFinite(dateRange.endDate.getTime()) ||
      dateRange.startDate > dateRange.endDate)
  ) {
    throw new Error(INVALID_RANGE);
  }

  return {
    ...(accountIds.length > 0 && { accounts: [...accountIds] }),
    ...(dateRange && {
      startDate: toLocalCalendarDate(dateRange.startDate),
      endDate: toLocalCalendarDate(dateRange.endDate),
    }),
    format,
  };
}

export type ExportSubmissionResult =
  | { status: 'accepted' }
  | { status: 'failed'; error: unknown };

/** An accepted request means the API queued the job, not that it finished. */
export async function submitExportRequest(
  exportData: (request: DataExportRequest) => Promise<DataExportResponse>,
  selection: ExportSelection,
): Promise<ExportSubmissionResult> {
  try {
    await exportData(buildExportRequest(selection));
    return { status: 'accepted' };
  } catch (error) {
    return { status: 'failed', error };
  }
}

/** Why an export was not started. */
export function exportErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return 'Too many exports. Wait a minute and try again. Your choices are saved.';
  }
  if (error instanceof Error && error.message === INVALID_RANGE) {
    return error.message;
  }
  return 'Check your connection and try again. Your choices are saved.';
}
