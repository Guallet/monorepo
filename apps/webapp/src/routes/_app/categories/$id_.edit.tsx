import { EditCategoryScreen } from '@/features/categories/screens/EditCategoryScreen';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/categories/$id_/edit')({
  component: EditCategoryPage,
});

function EditCategoryPage() {
  const { id } = Route.useParams();
  return <EditCategoryScreen categoryId={id} />;
}
