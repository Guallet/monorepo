import {
  isDateString,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

const FULL_DATE = /^\d{4}-\d{2}-\d{2}(?:$|[T ])/;

@ValidatorConstraint({ name: 'isStorableDate', async: false })
class StorableDate implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return (
      typeof value === 'string' &&
      FULL_DATE.test(value) &&
      isDateString(value, { strict: true }) &&
      Number.isFinite(new Date(value).getTime())
    );
  }

  defaultMessage() {
    return '$property must be a real date as YYYY-MM-DD, with an optional ISO 8601 time';
  }
}

/**
 * A full `YYYY-MM-DD` date that exists, with an optional time, and that
 * services can turn into the same day with `new Date()`.
 *
 * `@IsDateString({ strict: true })` alone also accepts ISO 8601 forms that
 * `new Date()` can't parse, such as `2031-04-30T`, or reads as another day:
 * `2031-002`, the second day of 2031, becomes 1 February.
 */
export const IsStorableDate = () => Validate(StorableDate);
