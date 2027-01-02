import { useUserScopedMutation } from '../userScopedMutation';
import { AiChatMessageDto, AiChatSessionDto } from '@guallet/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';

export const AI_CHAT_SESSIONS_QUERY_KEY = 'ai-chat-sessions';
export const AI_CHAT_MESSAGES_QUERY_KEY = 'ai-chat-messages';

export function useAiChatSessions() {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [AI_CHAT_SESSIONS_QUERY_KEY],
    queryFn: async () => {
      return await gualletClient.ai.getChatSessions();
    },
  });

  return {
    sessions:
      query.data?.filter((dto): dto is AiChatSessionDto => dto !== undefined) ??
      [],
    ...query,
  };
}

export function useAiChatMessages(sessionId?: string) {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [AI_CHAT_MESSAGES_QUERY_KEY, sessionId],
    queryFn: async () => {
      return await gualletClient.ai.getChatMessages(sessionId!);
    },
    enabled: Boolean(sessionId),
  });

  return {
    messages:
      query.data?.filter((dto): dto is AiChatMessageDto => dto !== undefined) ??
      [],
    ...query,
  };
}

export function useAiChatMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  // Nothing waits for it: without a connection it lasts until it is back.
  const invalidateSessions = () => {
    void queryClient.invalidateQueries({
      queryKey: [AI_CHAT_SESSIONS_QUERY_KEY],
    });
  };

  const createChatSessionMutation = useUserScopedMutation({
    mutationFn: async ({ agentId }: { agentId: string }) => {
      return await gualletClient.ai.createChatSession({ agentId });
    },
    onSuccess: invalidateSessions,
  });

  const renameChatSessionMutation = useUserScopedMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      return await gualletClient.ai.updateChatSession({
        id,
        request: { title },
      });
    },
    onSuccess: invalidateSessions,
  });

  const deleteChatSessionMutation = useUserScopedMutation({
    mutationFn: async (id: string) => {
      return await gualletClient.ai.deleteChatSession(id);
    },
    onSuccess: (_data, id) => {
      queryClient.removeQueries({
        queryKey: [AI_CHAT_MESSAGES_QUERY_KEY, id],
      });
      invalidateSessions();
    },
  });

  return {
    createChatSessionMutation,
    renameChatSessionMutation,
    deleteChatSessionMutation,
  };
}
