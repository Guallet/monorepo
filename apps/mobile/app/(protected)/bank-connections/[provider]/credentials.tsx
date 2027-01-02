import { BankCredentialsScreen } from '@/features/openbanking/screens/BankCredentialsScreen';
import { useLocalSearchParams } from 'expo-router';

export default function BankCredentialsRoute() {
  const { provider } = useLocalSearchParams<{ provider: string }>();
  return <BankCredentialsScreen providerId={provider} />;
}
