import { BankConnectionScreen } from '@/features/openbanking/screens/BankConnectionScreen';
import { useLocalSearchParams } from 'expo-router';

export default function BankConnectionRoute() {
  const { provider } = useLocalSearchParams<{ provider: string }>();
  return <BankConnectionScreen providerId={provider} />;
}
