import { ApiError } from '@guallet/api-client';
import type { TFunction } from 'i18next';

/**
 * Turns a failed category request into a message that says what to do next.
 * The API reports the problem through its status code only.
 */
export function categoryErrorMessage(
  t: TFunction,
  error: unknown,
  action: 'save' | 'delete',
): string {
  const status = error instanceof ApiError ? error.status : undefined;
  switch (status) {
    case 400:
      return action === 'save'
        ? t(
            'feature.categories.errors.save.invalid',
            'Check the category name and parent, then try again.',
          )
        : t(
            'feature.categories.errors.delete.invalid',
            'Could not delete this category. Refresh the page and try again.',
          );
    case 404:
      return action === 'save'
        ? t(
            'feature.categories.errors.save.notFound',
            'This category or its parent no longer exists. Refresh the page and try again.',
          )
        : t(
            'feature.categories.errors.delete.notFound',
            'This category no longer exists. Refresh the page.',
          );
    case 409:
      return action === 'save'
        ? t(
            'feature.categories.errors.save.conflict',
            'Move this category’s subcategories before changing its parent.',
          )
        : t(
            'feature.categories.errors.delete.conflict',
            'This category has subcategories or is used by a budget or a categorisation rule. Move or remove those first.',
          );
    case 429:
      return t(
        'feature.categories.errors.tooManyRequests',
        'Too many requests. Wait a moment and try again.',
      );
    default:
      return action === 'save'
        ? t(
            'feature.categories.errors.save.generic',
            'Could not save the category. Try again.',
          )
        : t(
            'feature.categories.errors.delete.generic',
            'Could not delete the category. Try again.',
          );
  }
}
