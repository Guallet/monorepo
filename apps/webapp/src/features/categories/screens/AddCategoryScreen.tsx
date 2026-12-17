import { COLOUR_SWATCHES } from '@/components/ColourSwatchPicker/colourSwatches';
import { FormScreen } from '@/components/Forms/FormScreen';
import { useCategory, useCategoryMutations } from '@guallet/api-react';
import { notifications } from '@mantine/notifications';
import { categoryErrorMessage } from '../categoryErrors';
import { useForm } from '@mantine/form';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  CategoryFormFields,
  CategoryFormValues,
} from '../components/CategoryForm/CategoryFormFields';
import { CategoryPreview } from '../components/CategoryForm/CategoryPreview';

const categoryFormDataSchema = z.object({
  name: z.string().trim().min(1, { message: 'Category name is required' }),
  icon: z.string().min(1, { message: 'Select an icon' }),
  colour: z.string().min(1, { message: 'Select a colour' }),
});

// The API requires both; start from the same defaults as the mobile form.
const DEFAULT_ICON = 'IconTag';
const DEFAULT_COLOUR = COLOUR_SWATCHES[0];

interface AddCategoryScreenProps {
  parentId?: string;
}

export function AddCategoryScreen({
  parentId,
}: Readonly<AddCategoryScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { createCategoryMutation } = useCategoryMutations();
  const { category: parent } = useCategory(parentId ?? null);

  const form = useForm<CategoryFormValues>({
    validate: zod4Resolver(categoryFormDataSchema),
    initialValues: { name: '', colour: DEFAULT_COLOUR, icon: DEFAULT_ICON },
  });

  function onFormSubmit(data: CategoryFormValues): void {
    createCategoryMutation.mutate(
      {
        request: {
          name: data.name,
          icon: data.icon,
          colour: data.colour,
          parentId: parentId,
        },
      },
      {
        onSuccess: () => {
          if (parentId) {
            navigate({ to: '/categories/$id', params: { id: parentId } });
          } else {
            navigate({ to: '/categories' });
          }
        },
        onError: (error) => {
          notifications.show({
            title: t(
              'feature.categories.save.error.title',
              'Could not save category',
            ),
            message: categoryErrorMessage(t, error, 'save'),
            color: 'red',
          });
        },
      },
    );
  }

  const goBack = () =>
    parentId
      ? navigate({ to: '/categories/$id', params: { id: parentId } })
      : navigate({ to: '/categories' });

  return (
    <FormScreen
      eyebrow={t('screens.categories.eyebrow', 'Categories')}
      title={
        parentId
          ? t('screens.categories.add.subcategoryTitle', 'New subcategory')
          : t('screens.categories.add.title', 'New category')
      }
      description={t(
        'screens.categories.add.description',
        'Group transactions so budgets and reports can add them up.',
      )}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={goBack}
      submitLabel={t('screens.categories.add.submitButton', 'Create category')}
      isSubmitting={createCategoryMutation.isPending}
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
