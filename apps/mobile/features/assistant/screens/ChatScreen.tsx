import { AppScreen } from '@/components/layout/AppScreen';
import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { useAiAgents, useAiChatSessions } from '@guallet/api-react';
import { Button, useTheme } from '@guallet/luna-mobile';
import { MoreIcon } from '@guallet/luna-mobile/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { ChatComposer } from '../components/ChatComposer';
import { ChatState } from '../components/ChatState';
import { MessageBubble } from '../components/MessageBubble';
import { useChat } from '../useChat';

/** Without an ID it is a new chat, made with the first message. */
export function ChatScreen({ chatId }: Readonly<{ chatId?: string }>) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const chat = useChat(chatId);
  const { sessions } = useAiChatSessions();
  const title =
    sessions.find(({ id }) => id === chat.chatId)?.title ?? 'New chat';

  return (
    <AppScreen
      headerOptions={{
        headerRight: () => (
          <>
            {chat.chatId && (
              <Pressable
                accessibilityLabel="Rename or delete this chat"
                accessibilityRole="button"
                hitSlop={spacing.md}
                onPress={() => router.push(`/assistant/${chat.chatId}/edit`)}
              >
                <MoreIcon color={colors.text.primary} size={spacing.lg} />
              </Pressable>
            )}
          </>
        ),
      }}
      headerTitle={title}
    >
      <ChatContent chat={chat} />
    </AppScreen>
  );
}

function ChatContent({ chat }: Readonly<{ chat: ReturnType<typeof useChat> }>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const { agents, ...agentsQuery } = useAiAgents();
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [isAgentSheetOpen, setIsAgentSheetOpen] = useState(false);
  const isNew = !chat.chatId;
  const agent = agents.find(({ id }) => id === selectedAgentId) ?? agents.at(0);

  if (chat.isLoading || (isNew && agentsQuery.isLoading)) {
    return <ChatState title="Loading…" isLoading />;
  }
  if (chat.isUnavailable) {
    return (
      <ChatState
        title="Couldn’t load this chat"
        body="Check your connection and try again."
        action="Try again"
        onAction={chat.refetch}
      />
    );
  }
  if (isNew && !agentsQuery.data) {
    return (
      <ChatState
        title="Couldn’t load your agents"
        body="Check your connection and try again."
        action="Try again"
        onAction={() => void agentsQuery.refetch()}
      />
    );
  }
  if (isNew && !agent) {
    return (
      <ChatState
        title="No agents yet"
        body="Add an AI provider and create an agent in the settings before starting a chat."
        action="Go back"
        onAction={() => router.back()}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      automaticOffset
      behavior="padding"
      style={styles.fill}
    >
      {isNew && (
        <View style={{ padding: spacing.md }}>
          <Button
            accessibilityLabel={`Agent: ${agent?.name}`}
            disabled={chat.isSending}
            variant="outline"
            onClick={() => setIsAgentSheetOpen(true)}
          >
            {`Agent: ${agent?.name}`}
          </Button>
        </View>
      )}
      {chat.items.length === 0 && (
        <ChatState
          title="Ask about your finances"
          body="For example: “Which category did I spend the most on last year?”"
        />
      )}
      {chat.items.length > 0 && (
        <FlatList
          contentContainerStyle={{ gap: spacing.sm, padding: spacing.md }}
          data={[...chat.items].reverse()}
          inverted
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          keyExtractor={({ id }) => id}
          ListHeaderComponent={<ReplyStatus chat={chat} />}
          renderItem={({ item }) => <MessageBubble {...item} />}
          style={styles.fill}
        />
      )}
      <ChatComposer
        isDisabled={chat.isSending && !chat.canStop}
        isReplying={chat.canStop}
        onSend={(content) => chat.send(content, agent?.id)}
        onStop={chat.stop}
      />
      <SelectionSheet
        onClose={() => setIsAgentSheetOpen(false)}
        onSelect={setSelectedAgentId}
        options={agents.map(({ id, name }) => ({ id, label: name }))}
        selectedId={agent?.id ?? null}
        title="Select agent"
        visible={isAgentSheetOpen}
      />
    </KeyboardAvoidingView>
  );
}

function ReplyStatus({ chat }: Readonly<{ chat: ReturnType<typeof useChat> }>) {
  const { colors, spacing, typography } = useTheme();
  if (chat.isWaiting) {
    return (
      <ActivityIndicator
        accessibilityLabel="Waiting for the reply"
        color={colors.accent.primary}
        style={styles.waiting}
      />
    );
  }
  if (!chat.problem) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text
        accessibilityLiveRegion="polite"
        style={{ color: colors.text.secondary, fontSize: typography.sizes.sm }}
      >
        {chat.problem}
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button style={styles.fill} onClick={chat.retry}>
          Try again
        </Button>
        <Button style={styles.fill} variant="outline" onClick={chat.refetch}>
          Check for a reply
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  waiting: { alignSelf: 'flex-start' },
});
