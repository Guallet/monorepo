import { ChatDetailsScreen } from '@/features/assistant/screens/ChatDetailsScreen';
import { useLocalSearchParams } from 'expo-router';

export default function ChatDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatDetailsScreen chatId={id} />;
}
