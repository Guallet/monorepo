import { AiAgentScreen } from '@/features/ai-settings/screens/AiAgentScreen';
import { useLocalSearchParams } from 'expo-router';

export default function AiAgentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AiAgentScreen key={id} agentId={id} />;
}
