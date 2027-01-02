import type { CategoryDto, UpdateCategoryRequest } from '@guallet/api-client';

export type CategoryForm = {
  name: string;
  parentId: string | null;
  icon: string;
  colour: string;
};

export function categoryForm(
  category: Pick<CategoryDto, 'name' | 'parentId' | 'icon' | 'colour'>,
): CategoryForm {
  return {
    name: category.name,
    parentId: category.parentId ?? null,
    icon: category.icon,
    colour: category.colour,
  };
}

export function eligibleCategoryParents(
  categories: readonly CategoryDto[],
  categoryId?: string,
): CategoryDto[] {
  const hasChildren = categories.some(
    (category) => category.parentId === categoryId,
  );
  if (categoryId && hasChildren) return [];
  return categories.filter(
    (category) => !category.parentId && category.id !== categoryId,
  );
}

/** Only what the user changed: the rest may be newer on the server. */
export function categoryChanges(
  form: CategoryForm,
  initial: CategoryForm,
): UpdateCategoryRequest {
  const changes: UpdateCategoryRequest = {};
  const name = form.name.trim();
  if (name !== initial.name.trim()) changes.name = name;
  // null moves a subcategory back to the top level.
  if (form.parentId !== initial.parentId) changes.parentId = form.parentId;
  if (form.icon !== initial.icon) changes.icon = form.icon;
  if (form.colour !== initial.colour) changes.colour = form.colour;
  return changes;
}

export function categoryFormChanged(
  form: CategoryForm,
  initial: CategoryForm,
): boolean {
  return Object.keys(categoryChanges(form, initial)).length > 0;
}
