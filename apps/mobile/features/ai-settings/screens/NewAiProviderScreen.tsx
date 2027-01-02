import { AppScreen } from '@/components/layout/AppScreen';
import { ProviderForm } from '../components/ProviderForm';

export function NewAiProviderScreen() {
  return (
    <AppScreen headerTitle="New AI provider">
      <ProviderForm />
    </AppScreen>
  );
}
