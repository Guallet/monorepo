import { AiProviderScreen } from '@/features/ai-settings/screens/AiProviderScreen';
import { useLocalSearchParams } from 'expo-router';

export default function AiProviderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AiProviderScreen key={id} connectionId={id} />;
}
