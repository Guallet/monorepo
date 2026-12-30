import { createFileRoute } from '@tanstack/react-router';
import { PropertyListScreen } from '@/features/properties/screens/PropertyListScreen';

export const Route = createFileRoute('/_app/properties/')({
  component: PropertyListScreen,
});
