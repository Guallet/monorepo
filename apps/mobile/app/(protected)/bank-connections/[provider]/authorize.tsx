import { BankAuthorizationScreen } from '@/features/openbanking/screens/BankAuthorizationScreen';
import { useLocalSearchParams } from 'expo-router';

export default function BankAuthorizationRoute() {
  const { provider } = useLocalSearchParams<{ provider: string }>();
  return <BankAuthorizationScreen providerId={provider} />;
}
