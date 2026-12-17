import { EditCategoryScreen } from '@/features/categories/screens/EditCategoryScreen';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/categories/$id_/edit')({
  component: EditCategoryPage,
});

function EditCategoryPage() {
  const { id } = Route.useParams();
  // A new form per category: the router keeps this component mounted when
  // only the id changes, and a draft must not carry over to another category.
  return <EditCategoryScreen key={id} categoryId={id} />;
}
