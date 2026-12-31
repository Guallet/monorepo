import { AppScreen } from '@/components/layout/AppScreen';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import type { AiChatSessionDto } from '@guallet/api-client';
import { useAiChatMutations, useAiChatSessions } from '@guallet/api-react';
import {
  Button,
  KeyboardAwareScrollView,
  Stack,
  TextInput,
  useAlert,
  useTheme,
  useToast,
} from '@guallet/luna-mobile';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Text } from 'react-native';
import { z } from 'zod';
import { ChatState } from '../components/ChatState';

const MAX_NAME_LENGTH = 60;
const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(MAX_NAME_LENGTH, `Use up to ${MAX_NAME_LENGTH} characters.`),
});

export function ChatDetailsScreen({ chatId }: Readonly<{ chatId: string }>) {
  const router = useRouter();
  const { sessions, data, isLoading, refetch } = useAiChatSessions();
  const found = sessions.find(({ id }) => id === chatId);
  // It stays while the deleted chat leaves the list.
  const [chat, setChat] = useState(found);
  if (found && !chat) setChat(found);

  if (chat) {
    return (
      <AppScreen headerTitle="Chat">
        <ChatForm chat={chat} />
      </AppScreen>
    );
  }
  if (isLoading) {
    return (
      <AppScreen headerTitle="Chat">
        <ChatState title="Loading…" isLoading />
      </AppScreen>
    );
  }
  if (!data) {
    return (
      <AppScreen headerTitle="Chat">
        <ChatState
          title="Couldn’t load this chat"
          body="Check your connection and try again."
          action="Try again"
          onAction={() => void refetch()}
        />
      </AppScreen>
    );
  }
  return (
    <AppScreen headerTitle="Chat">
      <ChatState
        title="Chat not found"
        body="Chats are deleted 30 days after the last message."
        action="See your chats"
        onAction={() => router.dismissTo('/assistant')}
      />
    </AppScreen>
  );
}

function ChatForm({ chat }: Readonly<{ chat: AiChatSessionDto }>) {
  const { colors, spacing, typography } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const showAlert = useAlert();
  const { renameChatSessionMutation, deleteChatSessionMutation } =
    useAiChatMutations();
  const [error, setError] = useState<string | null>(null);
  const isDeleting = deleteChatSessionMutation.isPending;

  const form = useForm({
    defaultValues: { title: chat.title },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value }) => {
      Keyboard.dismiss();
      setError(null);
      try {
        await onlineOnly(() =>
          renameChatSessionMutation.mutateAsync({
            id: chat.id,
            title: value.title.trim(),
          }),
        );
        toast.success('Chat renamed');
        router.back();
      } catch (cause) {
        setError(
          changeErrorMessage(cause, 'Couldn’t rename the chat. Try again.'),
        );
      }
    },
  });

  async function remove() {
    setError(null);
    try {
      await onlineOnly(() => deleteChatSessionMutation.mutateAsync(chat.id));
      toast.success('Chat deleted');
      router.dismissTo('/assistant');
    } catch (cause) {
      setError(
        changeErrorMessage(cause, 'Couldn’t delete the chat. Try again.'),
      );
    }
  }

  function confirmRemove() {
    Keyboard.dismiss();
    showAlert({
      title: 'Delete chat?',
      message: 'All its messages are deleted. This cannot be undone.',
      actions: [
        { text: 'Keep chat', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void remove(),
        },
      ],
    });
  }

  let deleteLabel = 'Delete chat';
  if (isDeleting) deleteLabel = 'Deleting…';

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={{ padding: spacing.md }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack gap={spacing.md}>
        <Text
          style={{
            color: colors.text.secondary,
            fontSize: typography.sizes.sm,
          }}
        >
          {`Agent: ${chat.agentName}`}
        </Text>
        <form.Field name="title">
          {(field) => (
            <TextInput
              accessibilityHint={field.state.meta.errors[0]?.message}
              error={field.state.meta.errors[0]?.message}
              label="Name"
              maxLength={MAX_NAME_LENGTH}
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              value={field.state.value}
            />
          )}
        </form.Field>
        {error && (
          <Text
            accessibilityRole="alert"
            style={{ color: colors.status.error }}
          >
            {error}
          </Text>
        )}
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => {
            let label = 'Save name';
            if (isSubmitting) label = 'Saving…';
            return (
              <>
                <Button
                  disabled={isSubmitting || isDeleting}
                  onClick={() => {
                    if (!form.state.isSubmitting) void form.handleSubmit();
                  }}
                >
                  {label}
                </Button>
                <Button
                  disabled={isSubmitting || isDeleting}
                  variant="subtle"
                  onClick={confirmRemove}
                >
                  <Text style={{ color: colors.status.error }}>
                    {deleteLabel}
                  </Text>
                </Button>
              </>
            );
          }}
        </form.Subscribe>
      </Stack>
    </KeyboardAwareScrollView>
  );
}
