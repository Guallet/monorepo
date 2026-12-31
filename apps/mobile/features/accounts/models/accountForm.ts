import { AccountTypeDto, type AccountDto } from '@guallet/api-client';
import { Currency } from '@guallet/money';
import { z } from 'zod';
import {
  getPropertyError,
  getPropertyFields,
  getPropertyValues,
  type PropertyKey,
} from './accountProperties';

const text = z.string();
const propertiesSchema: Record<PropertyKey, typeof text> = {
  accountNumber: text,
  sortCode: text,
  overdraft: text,
  interestRate: text,
  creditLimit: text,
  cycleDay: text,
  mortgageAmount: text,
  loanAmount: text,
  termLength: text,
};

/** The rules of the form; pass the account when it edits one. */
export const getAccountFormSchema = (account?: AccountDto | null) => {
  const savedProperties = getPropertyValues(account);
  return z
    .object({
      name: z.string().trim().min(1, 'Enter an account name.'),
      type: z.nativeEnum(AccountTypeDto),
      currency: z
        .string()
        .trim()
        .toUpperCase()
        .refine((code) => {
          try {
            Currency.fromISOCode(code);
            return true;
          } catch {
            return false;
          }
        }, 'Select a valid currency.'),
      balance: z
        .string()
        .trim()
        .regex(/^-?(?:\d+|\d*[.,]\d+)$/, 'Enter a valid balance.'),
      institutionId: z.string().nullable(),
      properties: z.object(propertiesSchema),
    })
    .superRefine((value, context) => {
      // Only what the form shows for this type of account.
      for (const field of getPropertyFields(value.type)) {
        // The API and the web take values that the form refuses, such as a
        // negative overdraft. They must not stop the user from renaming it.
        const isUnchanged =
          value.type === account?.type &&
          value.properties[field.key] === savedProperties[field.key];
        if (isUnchanged) continue;
        const message = getPropertyError(
          field,
          value.properties[field.key],
          value.currency,
        );
        if (!message) continue;
        context.addIssue({
          code: 'custom',
          path: ['properties', field.key],
          message,
        });
      }

      let currency: Currency;
      try {
        currency = Currency.fromISOCode(value.currency);
      } catch {
        return;
      }

      const normalizedBalance = value.balance.trim().replace(',', '.');
      if (!Number.isFinite(Number(normalizedBalance))) {
        context.addIssue({
          code: 'custom',
          path: ['balance'],
          message: 'Enter a valid balance.',
        });
        return;
      }

      const fraction = normalizedBalance.split('.')[1] ?? '';
      if (fraction.length > currency.decimalPlaces) {
        context.addIssue({
          code: 'custom',
          path: ['balance'],
          message: `${value.currency} supports up to ${currency.decimalPlaces} decimal places.`,
        });
      }
    });
};
