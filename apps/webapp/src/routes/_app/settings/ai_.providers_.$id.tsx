import { AiProviderDetailsScreen } from '@/features/settings/screens/AiProviderDetailsScreen';
import { Text } from '@mantine/core';
import {
  createFileRoute,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export const Route = createFileRoute('/_app/settings/ai_/providers_/$id')({
  component: AiProviderDetailsPage,
  errorComponent: ProviderError,
});

function AiProviderDetailsPage() {
  const { id } = Route.useParams();

  return <AiProviderDetailsScreen connectionId={id} />;
}

function ProviderError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  useEffect(() => {
    console.error('Error loading AI provider', error);
  }, [error]);
  return (
    <Text>
      {t(
        'screens.settings.ai.providers.detail.loadError',
        'Unable to load AI provider.',
      )}
    </Text>
  );
}
