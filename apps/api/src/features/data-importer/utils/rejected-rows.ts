import {
  AmbiguousAmountError,
  InvalidAmountError,
  InvalidCurrencyError,
} from 'src/utils/Money';

export type RejectionReason =
  | 'unmapped_account'
  | 'invalid_date'
  | 'invalid_currency'
  | 'invalid_amount'
  | 'ambiguous_amount';

/**
 * Counts the rows of an import that are not saved. Its summary is safe to log:
 * uploaded values, and errors that quote them, must never reach the logs.
 */
export class RejectedRows {
  private readonly counts = new Map<RejectionReason, number>();

  get total(): number {
    return [...this.counts.values()].reduce((sum, count) => sum + count, 0);
  }

  add(reason: RejectionReason): void {
    this.counts.set(reason, (this.counts.get(reason) ?? 0) + 1);
  }

  /** Counts an error of the amount parser. Any other error is thrown again. */
  addAmountError(error: unknown): void {
    if (error instanceof AmbiguousAmountError) {
      this.add('ambiguous_amount');
    } else if (error instanceof InvalidAmountError) {
      this.add('invalid_amount');
    } else if (error instanceof InvalidCurrencyError) {
      this.add('invalid_currency');
    } else {
      throw error;
    }
  }

  /** For example, "Rejected 3 rows: invalid_date=1, invalid_amount=2". */
  toString(): string {
    const reasons = [...this.counts].map(
      ([reason, count]) => `${reason}=${count}`,
    );
    return `Rejected ${this.total} rows: ${reasons.join(', ')}`;
  }
}
