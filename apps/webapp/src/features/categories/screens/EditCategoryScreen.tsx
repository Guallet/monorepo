import { COLOUR_SWATCHES } from '@/components/ColourSwatchPicker/colourSwatches';
import { FormScreen } from '@/components/Forms/FormScreen';
import { useCategory, useCategoryMutations } from '@guallet/api-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { categoryErrorMessage } from '../categoryErrors';
import {
  CategoryFormFields,
  CategoryFormValues,
} from '../components/CategoryForm/CategoryFormFields';
import { CategoryPreview } from '../components/CategoryForm/CategoryPreview';
import { createCategoryFormSchema } from '../components/CategoryForm/categoryFormSchema';

const FIELDS = ['name', 'icon', 'colour'] as const;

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
  const schema = useMemo(() => createCategoryFormSchema(t), [t]);

  const form = useForm<CategoryFormValues>({
    validate: zod4Resolver(schema),
    initialValues: { name: '', icon: '', colour: COLOUR_SWATCHES[0] },
  });

  // Follow the saved category as it refetches. Fields the user has edited
  // keep their draft; the rest show the latest saved value.
  const savedName = category?.name;
  const savedIcon = category?.icon;
  const savedColour = category?.colour;
  useEffect(() => {
    if (
      savedName === undefined ||
      savedIcon === undefined ||
      savedColour === undefined
    ) {
      return;
    }
    const saved = { name: savedName, icon: savedIcon, colour: savedColour };
    const draft = form.getValues();
    const before = form.getInitialValues();
    form.setInitialValues(saved);
    form.setValues(
      Object.fromEntries(
        FIELDS.map((field) => [
          field,
          draft[field] === before[field] ? saved[field] : draft[field],
        ]),
      ) as CategoryFormValues,
    );
    // Run only when the saved values change: setValues re-renders, and form
    // is a new object each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedName, savedIcon, savedColour]);

  const goBack = () =>
    navigate({ to: '/categories/$id', params: { id: categoryId } });

  async function onFormSubmit(values: CategoryFormValues) {
    try {
      const updatedCategory = await updateCategoryMutation.mutateAsync({
        id: categoryId,
        // Send only what the user changed, so a save does not overwrite
        // fields that were updated elsewhere while this form was open.
        request: Object.fromEntries(
          FIELDS.filter((field) => form.isDirty(field)).map((field) => [
            field,
            values[field],
          ]),
        ),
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
