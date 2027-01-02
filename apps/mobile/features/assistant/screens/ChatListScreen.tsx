import { AppScreen } from '@/components/layout/AppScreen';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { formatPreferenceDate } from '@/utils/formatPreferenceDate';
import type { AiChatSessionDto } from '@guallet/api-client';
import { useAiChatSessions } from '@guallet/api-react';
import { Button, useTheme } from '@guallet/luna-mobile';
import { ChevronRightIcon } from '@guallet/luna-mobile/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChatState } from '../components/ChatState';

export function ChatListScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const { sessions, ...query } = useAiChatSessions();
  const { dateFormat } = useMobileUserPreferences();
  const [isPulling, setIsPulling] = useState(false);

  async function refresh() {
    setIsPulling(true);
    await query.refetch();
    setIsPulling(false);
  }

  if (query.isLoading) {
    return (
      <AppScreen headerTitle="AI assistant">
        <ChatState title="Loading your chats…" isLoading />
      </AppScreen>
    );
  }
  if (!query.data) {
    return (
      <AppScreen headerTitle="AI assistant">
        <ChatState
          title="Couldn’t load your chats"
          body="Check your connection and try again."
          action="Try again"
          onAction={() => void query.refetch()}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen headerTitle="AI assistant">
      <FlatList
        contentContainerStyle={styles.list}
        data={sessions}
        keyExtractor={({ id }) => id}
        ListEmptyComponent={
          <ChatState
            title="No chats yet"
            body="The assistant answers questions about your finances. Your chats from the last 30 days appear here."
          />
        }
        refreshControl={
          <RefreshControl
            onRefresh={() => void refresh()}
            // Without a connection the request waits, and nothing is loading.
            refreshing={isPulling && query.fetchStatus === 'fetching'}
            tintColor={colors.accent.primary}
          />
        }
        renderItem={({ item }) => (
          <ChatRow
            chat={item}
            date={formatPreferenceDate(new Date(item.updatedAt), dateFormat)}
            onPress={() => router.push(`/assistant/${item.id}`)}
          />
        )}
      />
      <View style={{ padding: spacing.md }}>
        <Button onClick={() => router.push('/assistant/new')}>New chat</Button>
      </View>
    </AppScreen>
  );
}

function ChatRow({
  chat,
  date,
  onPress,
}: Readonly<{ chat: AiChatSessionDto; date: string; onPress: () => void }>) {
  const { colors, spacing, typography } = useTheme();
  return (
    <Pressable
      accessibilityLabel={`${chat.title}, ${chat.agentName}, ${date}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: colors.surface.border.primary,
          gap: spacing.md,
          opacity: pressed ? 0.7 : 1,
          padding: spacing.md,
        },
      ]}
    >
      <View style={styles.copy}>
        <Text
          numberOfLines={1}
          style={{ color: colors.text.primary, fontSize: typography.sizes.md }}
        >
          {chat.title}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: colors.text.secondary,
            fontSize: typography.sizes.sm,
          }}
        >
          {`${chat.agentName} · ${date}`}
        </Text>
      </View>
      <ChevronRightIcon color={colors.text.secondary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1 },
  row: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
  },
  copy: { flex: 1, minWidth: 0 },
});
