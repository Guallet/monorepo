import { useUserScopedMutation } from '../userScopedMutation';
import {
  CreateAiAgentRequest,
  CreateAiProviderConnectionRequest,
  UpdateAiAgentRequest,
  UpdateAiProviderConnectionRequest,
} from '@guallet/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';
import {
  AI_AGENTS_QUERY_KEY,
  AI_MODELS_QUERY_KEY,
  AI_PROVIDER_CONNECTIONS_QUERY_KEY,
} from './useAi';
import { AI_CHAT_SESSIONS_QUERY_KEY } from './useAiChat';

export function useAiMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  // Nothing waits for these: without a connection they last until it is back.
  const invalidateConnections = () => {
    void queryClient.invalidateQueries({
      queryKey: [AI_PROVIDER_CONNECTIONS_QUERY_KEY],
    });
  };

  const invalidateAgents = () => {
    void queryClient.invalidateQueries({ queryKey: [AI_AGENTS_QUERY_KEY] });
  };

  /** The chats of an agent are deleted with it. */
  const invalidateChats = () => {
    void queryClient.invalidateQueries({
      queryKey: [AI_CHAT_SESSIONS_QUERY_KEY],
    });
  };

  /** Forms read the lists right after a change, before they load again. */
  const storeItem = <T extends { id: string }>(listKey: string, item: T) => {
    queryClient.setQueryData<T[]>([listKey], (items) => {
      if (!items) return items;
      if (!items.some(({ id }) => id === item.id)) return [...items, item];
      return items.map((current) => (current.id === item.id ? item : current));
    });
  };

  const createProviderConnectionMutation = useUserScopedMutation({
    // Its variables have the API token.
    gcTime: 0,
    mutationFn: async (request: CreateAiProviderConnectionRequest) => {
      return await gualletClient.ai.createProviderConnection(request);
    },
    onSuccess: (connection) => {
      storeItem(AI_PROVIDER_CONNECTIONS_QUERY_KEY, connection);
      invalidateConnections();
    },
  });

  const updateProviderConnectionMutation = useUserScopedMutation({
    // Its variables have the API token.
    gcTime: 0,
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdateAiProviderConnectionRequest;
    }) => {
      return await gualletClient.ai.updateProviderConnection({ id, request });
    },
    onSuccess: (connection, variables) => {
      storeItem(AI_PROVIDER_CONNECTIONS_QUERY_KEY, connection);
      queryClient.removeQueries({
        queryKey: [AI_MODELS_QUERY_KEY, variables.id],
      });
      invalidateConnections();
      // Agents have the name of their provider.
      invalidateAgents();
    },
  });

  const deleteProviderConnectionMutation = useUserScopedMutation({
    mutationFn: async (id: string) => {
      return await gualletClient.ai.deleteProviderConnection(id);
    },
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: [AI_MODELS_QUERY_KEY, id] });
      invalidateConnections();
      invalidateAgents();
      invalidateChats();
    },
  });

  const createAgentMutation = useUserScopedMutation({
    mutationFn: async (request: CreateAiAgentRequest) => {
      return await gualletClient.ai.createAgent(request);
    },
    onSuccess: (agent) => {
      storeItem(AI_AGENTS_QUERY_KEY, agent);
      invalidateAgents();
    },
  });

  const updateAgentMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdateAiAgentRequest;
    }) => {
      return await gualletClient.ai.updateAgent({ id, request });
    },
    onSuccess: (agent, { request }) => {
      storeItem(AI_AGENTS_QUERY_KEY, agent);
      invalidateAgents();
      // Chat summaries include the agent's display name.
      if (request.name !== undefined) invalidateChats();
    },
  });

  const deleteAgentMutation = useUserScopedMutation({
    mutationFn: async (id: string) => {
      return await gualletClient.ai.deleteAgent(id);
    },
    onSuccess: () => {
      invalidateAgents();
      invalidateChats();
    },
  });

  return {
    createProviderConnectionMutation,
    updateProviderConnectionMutation,
    deleteProviderConnectionMutation,
    createAgentMutation,
    updateAgentMutation,
    deleteAgentMutation,
  };
}
