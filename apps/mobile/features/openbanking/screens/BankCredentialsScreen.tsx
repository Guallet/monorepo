import {
  InstitutionButton,
  InstitutionText,
} from '@/features/institutions/components/InstitutionUi';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import {
  ApiError,
  type BankConnectionDto,
  type BankCredentialsRequestDto,
  type BankProviderDto,
} from '@guallet/api-client';
import { useBankConnectionMutations } from '@guallet/api-react';
import {
  KeyboardAwareScrollView,
  Stack,
  TextInput,
  useTheme,
  useToast,
} from '@guallet/luna-mobile';
import { revalidateLogic, useForm, useStore } from '@tanstack/react-form';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { z } from 'zod';
import { ProviderScreen } from '../components/BankScreen';

const MAX_LENGTH = 4096;
const labels: Record<keyof BankCredentialsRequestDto, string> = {
  apiKey: 'API key or personal access token',
  secretId: 'Secret ID',
  secretKey: 'Secret key',
};
function saveErrorMessage(error: unknown) {
  // Set up on the web, or by a request whose answer got lost.
  if (error instanceof ApiError && error.status === 409) {
    return 'This provider is already set up. Save again to replace its credentials.';
  }
  return 'Couldn’t save the credentials. Check them with your provider and try again.';
}
const createSchema = ({ credentialFields }: BankProviderDto) =>
  z
    .object({
      apiKey: z.string(),
      secretId: z.string(),
      secretKey: z.string(),
    })
    .superRefine((values, context) => {
      for (const { name } of credentialFields) {
        const value = values[name].trim();
        if (value && value.length <= MAX_LENGTH) continue;
        context.addIssue({
          code: 'custom',
          path: [name],
          message: 'Enter a valid credential.',
        });
      }
    });

export function BankCredentialsScreen({
  providerId,
}: Readonly<{ providerId: string }>) {
  return (
    <ProviderScreen providerId={providerId}>
      {(provider, connection) => (
        <BankCredentialsForm provider={provider} connection={connection} />
      )}
    </ProviderScreen>
  );
}

function BankCredentialsForm({
  provider,
  connection,
}: Readonly<{ provider: BankProviderDto; connection?: BankConnectionDto }>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { create, replaceCredentials } = useBankConnectionMutations();
  const [error, setError] = useState<string | null>(null);
  // Saving creates the connection, which must not change the text on the way out.
  const [isNew] = useState(!connection);

  async function save(credentials: BankCredentialsRequestDto) {
    if (connection) {
      await replaceCredentials.mutateAsync({ id: connection.id, credentials });
      return;
    }
    await create.mutateAsync({ providerId: provider.id, credentials });
  }

  const form = useForm({
    defaultValues: { apiKey: '', secretId: '', secretKey: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: createSchema(provider) },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value }) => {
      Keyboard.dismiss();
      setError(null);
      const credentials: BankCredentialsRequestDto = Object.fromEntries(
        provider.credentialFields.map(({ name }) => [name, value[name].trim()]),
      );
      try {
        await onlineOnly(() => save(credentials));
        toast.success('Credentials checked and saved');
        if (!isNew) {
          router.back();
        } else if (provider.supportsBankAuthorization) {
          router.replace(`/bank-connections/${provider.id}/authorize`);
        } else {
          router.replace(`/bank-connections/${provider.id}/accounts`);
        }
      } catch (cause) {
        setError(changeErrorMessage(cause, saveErrorMessage(cause)));
      } finally {
        // Mutations keep what they sent.
        create.reset();
        replaceCredentials.reset();
      }
    },
  });

  // The fields only render again by themselves when their own value changes.
  const isSaving = useStore(form.store, (state) => state.isSubmitting);

  let help =
    'Use credentials from your own provider account. They are encrypted before they are saved.';
  let submitLabel = 'Check and save';
  if (!isNew) {
    help =
      'Your current credentials stay active until the new ones are checked. Saved ones can’t be shown.';
    submitLabel = 'Check and replace';
  }
  if (isSaving) submitLabel = 'Checking with your provider…';

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={{ padding: spacing.md }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack gap={spacing.md}>
        <InstitutionText secondary>{help}</InstitutionText>
        {provider.credentialFields.map(({ name, secret }) => (
          <form.Field key={name} name={name}>
            {(field) => (
              <TextInput
                accessibilityHint={field.state.meta.errors[0]?.message}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect={false}
                disabled={isSaving}
                error={field.state.meta.errors[0]?.message}
                label={labels[name]}
                onBlur={field.handleBlur}
                onChangeText={field.handleChange}
                secureTextEntry={secret}
                spellCheck={false}
                value={field.state.value}
              />
            )}
          </form.Field>
        ))}
        {error && <InstitutionText error>{error}</InstitutionText>}
        <InstitutionButton
          disabled={isSaving}
          onClick={() => {
            if (!form.state.isSubmitting) void form.handleSubmit();
          }}
        >
          {submitLabel}
        </InstitutionButton>
      </Stack>
    </KeyboardAwareScrollView>
  );
}
