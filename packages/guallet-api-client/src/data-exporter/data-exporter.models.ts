export interface DataExportRequest {
  /** Inclusive calendar date in `YYYY-MM-DD` format. */
  startDate?: string;
  /** Inclusive calendar date in `YYYY-MM-DD` format. */
  endDate?: string;
  accounts?: string[];
  format?: 'csv' | 'ofe' | 'json';
}

export interface DataExportResponse {
  message: string;
}
