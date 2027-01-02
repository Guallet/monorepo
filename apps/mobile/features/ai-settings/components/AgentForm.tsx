import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { InstitutionText } from '@/features/institutions/components/InstitutionUi';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { withSentFields } from '@/utils/sentFields';
import { useFormExit } from '@/utils/useFormExit';
import type {
  AiAgentDto,
  AiProviderConnectionDto,
  UpdateAiAgentRequest,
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
import { hasSameValues, providerLabels } from '../aiSettings';
import { FormButtons } from './FormButtons';
import { ModelSheet } from './ModelSheet';
import { PickerField } from './PickerField';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(100, 'Use up to 100 characters.'),
  connectionId: z.string().min(1, 'Choose a provider.'),
  modelId: z.string().min(1, 'Choose a model.'),
  modelName: z.string(),
  customPrompt: z.string().trim().max(10_000, 'Use up to 10000 characters.'),
});

interface AgentFormProps {
  /** The agent to change, or nothing to create one. */
  agent?: AiAgentDto;
  connections: AiProviderConnectionDto[];
}

export function AgentForm({ agent, connections }: Readonly<AgentFormProps>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { createAgentMutation, updateAgentMutation, deleteAgentMutation } =
    useAiMutations();
  const [sheet, setSheet] = useState<'provider' | 'model' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A failed save may still have been stored.
  const [sentFields, setSentFields] = useState<(keyof UpdateAiAgentRequest)[]>(
    [],
  );
  const latestValues = {
    name: agent?.name ?? '',
    connectionId: agent?.connectionId ?? connections[0]?.id ?? '',
    modelId: agent?.modelId ?? '',
    modelName: agent?.modelName ?? agent?.modelId ?? '',
    customPrompt: agent?.customPrompt ?? '',
  };
  const [defaultValues, setDefaultValues] = useState(latestValues);

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value }) => {
      Keyboard.dismiss();
      setError(null);
      const name = value.name.trim();
      const customPrompt = value.customPrompt.trim();
      const model = {
        connectionId: value.connectionId,
        modelId: value.modelId,
        // Providers write long names, and the ID is enough without it.
        modelName: value.modelName.slice(0, 200),
      };
      try {
        await onlineOnly(async () => {
          if (!agent) {
            const request = { ...model, name, customPrompt };
            await createAgentMutation.mutateAsync(request);
            return;
          }
          const hasNewModel =
            value.connectionId !== defaultValues.connectionId ||
            value.modelId !== defaultValues.modelId;
          // What didn't change here can have changed on another device.
          const changes: UpdateAiAgentRequest = {
            ...(hasNewModel && model),
            ...(name !== defaultValues.name && { name }),
            ...(customPrompt !== defaultValues.customPrompt && {
              customPrompt,
            }),
          };
          const request = withSentFields(
            changes,
            { ...model, name, customPrompt },
            sentFields,
          );
          setSentFields(Object.keys(request) as typeof sentFields);
          await updateAgentMutation.mutateAsync({ id: agent.id, request });
        });
        toast.success('Agent saved');
        finish();
      } catch (cause) {
        setError(
          changeErrorMessage(cause, 'Couldn’t save the agent. Try again.'),
        );
      }
    },
  });

  // The first ones can come from the cache. An edit must not be replaced.
  const isTouched = useSelector(form.store, (state) => state.isTouched);
  if (agent && !isTouched && !hasSameValues(latestValues, defaultValues)) {
    setDefaultValues(latestValues);
  }
  const isDirty = useSelector(
    form.store,
    ({ values }) => !hasSameValues(values, defaultValues),
  );
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const finish = useFormExit({
    isDirty,
    isPending: isSubmitting || deleteAgentMutation.isPending,
    onClose: () => router.back(),
  });

  async function deleteAgent(id: string) {
    setError(null);
    try {
      await onlineOnly(() => deleteAgentMutation.mutateAsync(id));
      toast.success('Agent deleted');
      finish();
    } catch (cause) {
      setError(
        changeErrorMessage(cause, 'Couldn’t delete the agent. Try again.'),
      );
    }
  }

  function open(name: 'provider' | 'model') {
    Keyboard.dismiss();
    setSheet(name);
  }

  const connectionId = useSelector(
    form.store,
    ({ values }) => values.connectionId,
  );
  const modelName = useSelector(form.store, ({ values }) => values.modelName);
  const options = connections.map(({ id, displayName, provider }) => ({
    id,
    label: `${displayName} (${providerLabels[provider]})`,
  }));

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={{ padding: spacing.md }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack gap={spacing.md}>
        <form.Field name="name">
          {(field) => (
            <TextInput
              accessibilityHint={field.state.meta.errors[0]?.message}
              disabled={isSubmitting}
              error={field.state.meta.errors[0]?.message}
              label="Name"
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              placeholder="For example, Budget coach"
              value={field.state.value}
            />
          )}
        </form.Field>
        <form.Field name="connectionId">
          {(field) => (
            <>
              <PickerField
                disabled={isSubmitting}
                error={field.state.meta.errors[0]?.message}
                label="Provider"
                onPress={() => open('provider')}
                placeholder="Choose a provider"
                value={
                  options.find(({ id }) => id === field.state.value)?.label ??
                  null
                }
              />
              <SelectionSheet
                onClose={() => setSheet(null)}
                onSelect={(id) => {
                  if (!id || id === field.state.value) return;
                  field.handleChange(id);
                  // Each provider has its own models.
                  form.setFieldValue('modelId', '');
                  form.setFieldValue('modelName', '');
                }}
                options={options}
                selectedId={field.state.value}
                title="Choose a provider"
                visible={sheet === 'provider'}
              />
            </>
          )}
        </form.Field>
        <form.Field name="modelId">
          {(field) => (
            <>
              <PickerField
                disabled={isSubmitting || !connectionId}
                error={field.state.meta.errors[0]?.message}
                label="Model"
                onPress={() => open('model')}
                placeholder="Choose a model"
                value={modelName || null}
              />
              <ModelSheet
                connectionId={connectionId}
                isOpen={sheet === 'model'}
                onClose={() => setSheet(null)}
                onSelect={({ id, name }) => {
                  field.handleChange(id);
                  form.setFieldValue('modelName', name || id);
                }}
                selectedId={field.state.value}
              />
            </>
          )}
        </form.Field>
        <form.Field name="customPrompt">
          {(field) => (
            <TextInput
              accessibilityHint={field.state.meta.errors[0]?.message}
              description="How you want it to answer. The rules of Guallet still apply."
              disabled={isSubmitting}
              error={field.state.meta.errors[0]?.message}
              label="Instructions (optional)"
              multiline
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              placeholder="For example, Be brief and answer in Spanish"
              style={{ minHeight: spacing.xxl * 2 }}
              textAlignVertical="top"
              value={field.state.value}
            />
          )}
        </form.Field>
        {error && <InstitutionText error>{error}</InstitutionText>}
        <FormButtons
          deletion={
            agent && {
              label: 'Delete agent',
              title: 'Delete agent?',
              message: 'This also deletes its chats. It cannot be undone.',
              isPending: deleteAgentMutation.isPending,
              onConfirm: () => void deleteAgent(agent.id),
            }
          }
          isSubmitting={isSubmitting}
          onSubmit={() => {
            if (!form.state.isSubmitting) void form.handleSubmit();
          }}
          submitLabel="Save agent"
        />
      </Stack>
    </KeyboardAwareScrollView>
  );
}
