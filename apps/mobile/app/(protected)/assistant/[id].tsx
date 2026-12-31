import { ChatScreen } from '@/features/assistant/screens/ChatScreen';
import { useLocalSearchParams } from 'expo-router';

export default function ChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatScreen key={id} chatId={id} />;
}
