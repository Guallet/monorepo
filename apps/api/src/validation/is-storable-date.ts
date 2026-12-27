import {
  isDateString,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'isStorableDate', async: false })
class StorableDate implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return (
      typeof value === 'string' &&
      isDateString(value, { strict: true }) &&
      Number.isFinite(new Date(value).getTime())
    );
  }

  defaultMessage() {
    return '$property must be a valid ISO 8601 date string';
  }
}

/**
 * An ISO 8601 date or date-time that exists and that services can turn into a
 * `Date`. `@IsDateString({ strict: true })` alone also accepts forms that
 * `new Date()` can't parse, such as `2031-04-30T` or an offset of `+01`.
 */
export const IsStorableDate = () => Validate(StorableDate);
