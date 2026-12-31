import { BankCallbackScreen } from '@/features/openbanking/screens/BankCallbackScreen';
import { useLocalSearchParams } from 'expo-router';

export default function BankCallbackRoute() {
  const params = useLocalSearchParams<{
    connectionId?: string;
    authorizationId?: string;
    result?: string;
  }>();
  return <BankCallbackScreen key={params.authorizationId} {...params} />;
}
