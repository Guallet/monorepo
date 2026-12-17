import type { TFunction } from 'i18next';
import { z } from 'zod';

/** Validation for the category create and edit forms. */
export function createCategoryFormSchema(t: TFunction) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, {
        message: t(
          'screens.categories.form.errors.nameRequired',
          'Category name is required',
        ),
      }),
    icon: z.string().min(1, {
      message: t(
        'screens.categories.form.errors.iconRequired',
        'Select an icon',
      ),
    }),
    colour: z.string().min(1, {
      message: t(
        'screens.categories.form.errors.colourRequired',
        'Select a colour',
      ),
    }),
  });
}
