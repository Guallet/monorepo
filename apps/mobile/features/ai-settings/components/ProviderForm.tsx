import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { InstitutionText } from '@/features/institutions/components/InstitutionUi';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { useFormExit } from '@/utils/useFormExit';
import {
  AI_PROVIDERS,
  type AiProvider,
  type AiProviderConnectionDto,
} from '@guallet/api-client';
import { useAiMutations } from '@guallet/api-react';
import {
  KeyboardAwareScrollView,
  Stack,
  TextInput,
  useTheme,
  useToast,
} from '@guallet/luna-mobile';
import { revalidateLogic, useForm, useSelector } from '@tanstack/react-form';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { z } from 'zod';
import { getProviderError, hasSameValues, providerLabels } from '../aiSettings';
import { FormButtons } from './FormButtons';
import { PickerField } from './PickerField';

const createSchema = (isNew: boolean) =>
  z.object({
    provider: z.enum(AI_PROVIDERS),
    displayName: z
      .string()
      .trim()
      .min(1, 'Enter a name.')
      .max(100, 'Use up to 100 characters.'),
    // An empty one keeps the saved token.
    apiToken: z
      .string()
      .trim()
      .max(1024, 'Use up to 1024 characters.')
      .refine((token) => !isNew || token !== '', 'Enter an API token.'),
  });

/** Adds a provider, or changes the name or the token of `connection`. */
export function ProviderForm({
  connection,
}: Readonly<{ connection?: AiProviderConnectionDto }>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const {
    createProviderConnectionMutation: create,
    updateProviderConnectionMutation: update,
    deleteProviderConnectionMutation: remove,
  } = useAiMutations();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A failed save may still have been stored.
  const [hasSentName, setHasSentName] = useState(false);
  const latestValues = {
    provider: connection?.provider ?? ('openai' as AiProvider),
    displayName: connection?.displayName ?? '',
    apiToken: '',
  };
  const [defaultValues, setDefaultValues] = useState(latestValues);

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: createSchema(!connection) },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value }) => {
      Keyboard.dismiss();
      setError(null);
      const displayName = value.displayName.trim();
      const apiToken = value.apiToken.trim();
      try {
        await onlineOnly(async () => {
          if (!connection) {
            const { provider } = value;
            await create.mutateAsync({ provider, displayName, apiToken });
            return;
          }
          // What didn't change here can have changed on another device.
          const hasNewName =
            hasSentName || displayName !== defaultValues.displayName;
          setHasSentName(hasNewName);
          await update.mutateAsync({
            id: connection.id,
            request: {
              displayName: hasNewName ? displayName : undefined,
              apiToken: apiToken || undefined,
            },
          });
        });
        toast.success('Provider saved');
        finish();
      } catch (cause) {
        setError(getProviderError(cause));
      } finally {
        // Until then the mutation keeps the token.
        create.reset();
        update.reset();
      }
    },
  });

  // The first ones can come from the cache. An edit must not be replaced.
  const isTouched = useSelector(form.store, (state) => state.isTouched);
  if (connection && !isTouched && !hasSameValues(latestValues, defaultValues)) {
    setDefaultValues(latestValues);
  }
  const isDirty = useSelector(
    form.store,
    ({ values }) => !hasSameValues(values, defaultValues),
  );
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const finish = useFormExit({
    isDirty,
    isPending: isSubmitting || remove.isPending,
    onClose: () => router.back(),
  });

  async function deleteConnection(id: string) {
    setError(null);
    try {
      await onlineOnly(() => remove.mutateAsync(id));
      toast.success('Provider deleted');
      finish();
    } catch (cause) {
      setError(
        changeErrorMessage(cause, 'Couldn’t delete the provider. Try again.'),
      );
    }
  }

  let tokenLabel = 'API token';
  let tokenHelp = 'It is encrypted before it is saved.';
  if (connection) {
    tokenLabel = 'New API token';
    tokenHelp = 'Leave it empty to keep the saved one.';
    if (connection.tokenHint) {
      tokenHelp = `Leave it empty to keep the saved one (${connection.tokenHint}).`;
    }
  }

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={{ padding: spacing.md }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack gap={spacing.md}>
        <form.Field name="provider">
          {(field) => (
            <>
              <PickerField
                // The API can't move a connection to another provider.
                disabled={Boolean(connection) || isSubmitting}
                label="Provider"
                onPress={() => {
                  Keyboard.dismiss();
                  setIsSheetOpen(true);
                }}
                placeholder="Choose a provider"
                value={providerLabels[field.state.value]}
              />
              <SelectionSheet
                onClose={() => setIsSheetOpen(false)}
                onSelect={(id) => field.handleChange(id as AiProvider)}
                options={AI_PROVIDERS.map((id) => ({
                  id,
                  label: providerLabels[id],
                }))}
                selectedId={field.state.value}
                title="Choose a provider"
                visible={isSheetOpen}
              />
            </>
          )}
        </form.Field>
        <form.Field name="displayName">
          {(field) => (
            <TextInput
              accessibilityHint={field.state.meta.errors[0]?.message}
              disabled={isSubmitting}
              error={field.state.meta.errors[0]?.message}
              label="Name"
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              placeholder="For example, My OpenAI key"
              value={field.state.value}
            />
          )}
        </form.Field>
        <form.Field name="apiToken">
          {(field) => (
            <TextInput
              accessibilityHint={
                field.state.meta.errors[0]?.message ?? tokenHelp
              }
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect={false}
              description={tokenHelp}
              disabled={isSubmitting}
              error={field.state.meta.errors[0]?.message}
              label={tokenLabel}
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              secureTextEntry
              spellCheck={false}
              value={field.state.value}
            />
          )}
        </form.Field>
        {error && <InstitutionText error>{error}</InstitutionText>}
        <FormButtons
          deletion={
            connection && {
              label: 'Delete provider',
              title: 'Delete provider?',
              message:
                'This also deletes its agents and their chats. It cannot be undone.',
              isPending: remove.isPending,
              onConfirm: () => void deleteConnection(connection.id),
            }
          }
          isSubmitting={isSubmitting}
          onSubmit={() => {
            if (!form.state.isSubmitting) void form.handleSubmit();
          }}
          submitLabel="Save provider"
          submittingLabel="Checking and saving…"
        />
      </Stack>
    </KeyboardAwareScrollView>
  );
}
