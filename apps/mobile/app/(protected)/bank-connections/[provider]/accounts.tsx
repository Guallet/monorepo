import { BankAccountsScreen } from '@/features/openbanking/screens/BankAccountsScreen';
import { useLocalSearchParams } from 'expo-router';

export default function BankAccountsRoute() {
  const { provider } = useLocalSearchParams<{ provider: string }>();
  return <BankAccountsScreen providerId={provider} />;
}
