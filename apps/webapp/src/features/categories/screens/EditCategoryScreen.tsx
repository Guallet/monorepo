import { COLOUR_SWATCHES } from '@/components/ColourSwatchPicker/colourSwatches';
import { FormScreen } from '@/components/Forms/FormScreen';
import { useCategory, useCategoryMutations } from '@guallet/api-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { categoryErrorMessage } from '../categoryErrors';
import {
  CategoryFormFields,
  CategoryFormValues,
} from '../components/CategoryForm/CategoryFormFields';
import { CategoryPreview } from '../components/CategoryForm/CategoryPreview';

const categoryFormSchema = z.object({
  name: z.string().trim().min(1, { message: 'Category name is required' }),
  icon: z.string().min(1, { message: 'Select an icon' }),
  colour: z.string().min(1, { message: 'Select a colour' }),
});

interface EditCategoryScreenProps {
  categoryId: string;
}

export function EditCategoryScreen({
  categoryId,
}: Readonly<EditCategoryScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { category, isLoading } = useCategory(categoryId);
  const { category: parent } = useCategory(category?.parentId ?? null);
  const { updateCategoryMutation } = useCategoryMutations();
  const syncedIdRef = useRef<string | null>(null);

  const form = useForm<CategoryFormValues>({
    validate: zod4Resolver(categoryFormSchema),
    initialValues: { name: '', icon: '', colour: COLOUR_SWATCHES[0] },
  });

  useEffect(() => {
    if (category && syncedIdRef.current !== category.id) {
      form.setValues({
        name: category.name,
        icon: category.icon,
        colour: category.colour,
      });
      syncedIdRef.current = category.id;
    }
  }, [category, form]);

  const goBack = () =>
    navigate({ to: '/categories/$id', params: { id: categoryId } });

  async function onFormSubmit(values: CategoryFormValues) {
    try {
      const updatedCategory = await updateCategoryMutation.mutateAsync({
        id: categoryId,
        request: {
          name: values.name,
          icon: values.icon,
          colour: values.colour,
        },
      });
      notifications.show({
        title: t('feature.categories.save.success.title', 'Category updated'),
        message: t(
          'feature.categories.save.success.message',
          '{{name}} has been updated.',
          { name: updatedCategory.name },
        ),
        color: 'green',
      });
      goBack();
    } catch (error) {
      notifications.show({
        title: t(
          'feature.categories.save.error.title',
          'Could not save category',
        ),
        message: categoryErrorMessage(t, error, 'save'),
        color: 'red',
      });
    }
  }

  return (
    <FormScreen
      eyebrow={t('screens.categories.eyebrow', 'Categories')}
      title={t('screens.categories.edit.title', 'Edit category')}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={goBack}
      submitLabel={t('screens.categories.edit.submitButton', 'Save changes')}
      isSubmitting={updateCategoryMutation.isPending}
      isLoading={isLoading}
      aside={
        <CategoryPreview
          name={form.values.name}
          icon={form.values.icon}
          colour={form.values.colour}
          parentName={parent?.name}
        />
      }
    >
      <CategoryFormFields form={form} />
    </FormScreen>
  );
}
