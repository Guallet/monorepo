import { FormCard } from '@/components/Forms/FormCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { FormSection } from '@/components/Forms/FormSection';
import { AI_PROVIDERS, AiProvider, ApiError } from '@guallet/api-client';
import { useAiMutations } from '@guallet/api-react';
import { PasswordInput, Select, SimpleGrid, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

const providerLabels: Record<AiProvider, string> = {
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
  vercel_ai_gateway: 'Vercel AI Gateway',
};

type ProviderFormValues = {
  provider: AiProvider;
  displayName: string;
  apiToken: string;
};

export function NewAiProviderScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { createProviderConnectionMutation } = useAiMutations();

  const form = useForm<ProviderFormValues>({
    initialValues: {
      provider: 'openai',
      displayName: '',
      apiToken: '',
    },
    validate: {
      displayName: (value) =>
        value.trim() === ''
          ? t(
              'screens.settings.ai.providers.form.displayName.error',
              'Name is required',
            )
          : null,
      apiToken: (value) =>
        value.trim() === ''
          ? t(
              'screens.settings.ai.providers.form.apiToken.error',
              'API token is required',
            )
          : null,
    },
  });

  const providerOptions = AI_PROVIDERS.map((provider) => ({
    value: provider,
    label: providerLabels[provider],
  }));

  const save = async (values: ProviderFormValues) => {
    try {
      await createProviderConnectionMutation.mutateAsync({
        provider: values.provider,
        displayName: values.displayName,
        apiToken: values.apiToken,
      });
      notifications.show({
        message: t(
          'screens.settings.ai.providers.form.success',
          'AI provider saved.',
        ),
        color: 'success',
      });
      navigate({ to: '/settings/ai/providers' });
    } catch (error) {
      console.error('Failed to save AI provider:', error);
      const invalidTokenMessage = t(
        'screens.settings.ai.providers.form.apiToken.invalid',
        'API token is not valid',
      );
      const isInvalidTokenError =
        error instanceof ApiError && error.status === 400;

      if (isInvalidTokenError) {
        form.setFieldError('apiToken', invalidTokenMessage);
      }

      notifications.show({
        title: t('screens.settings.ai.error.title', 'Error'),
        message: isInvalidTokenError
          ? invalidTokenMessage
          : t(
              'screens.settings.ai.providers.form.error',
              'Failed to save AI provider.',
            ),
        color: 'error',
      });
    }
  };

  return (
    <FormScreen
      eyebrow={t('screens.settings.ai.providers.backButton', 'AI providers')}
      title={t('screens.settings.ai.providers.new.title', 'New AI provider')}
      description={t(
        'screens.settings.ai.providers.new.description',
        'Choose a provider and add an API token that can list models.',
      )}
      onSubmit={form.onSubmit(save)}
      onClose={() => navigate({ to: '/settings/ai/providers' })}
      submitLabel={t(
        'screens.settings.ai.providers.new.submitButton',
        'Save provider',
      )}
      isSubmitting={createProviderConnectionMutation.isPending}
    >
      <FormCard>
        <FormSection>
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
            <Select
              required
              label={t(
                'screens.settings.ai.providers.form.provider.label',
                'Provider',
              )}
              data={providerOptions}
              allowDeselect={false}
              {...form.getInputProps('provider')}
            />
            <TextInput
              required
              label={t(
                'screens.settings.ai.providers.form.displayName.label',
                'Provider name',
              )}
              placeholder={t(
                'screens.settings.ai.providers.form.displayName.placeholder',
                'OpenAI personal key',
              )}
              {...form.getInputProps('displayName')}
            />
          </SimpleGrid>
        </FormSection>
        <FormSection
          title={t(
            'screens.settings.ai.providers.form.apiToken.label',
            'API token',
          )}
          description={t(
            'screens.settings.ai.providers.form.apiToken.description',
            'Stored encrypted. Only its last characters are shown after you save.',
          )}
        >
          <PasswordInput
            required
            aria-label={t(
              'screens.settings.ai.providers.form.apiToken.label',
              'API token',
            )}
            placeholder={t(
              'screens.settings.ai.providers.form.apiToken.placeholder',
              'Paste API token',
            )}
            {...form.getInputProps('apiToken')}
          />
        </FormSection>
      </FormCard>
    </FormScreen>
  );
}
