import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreateDecisionConnectionRequest,
  UpdateDecisionConnectionRequest,
  ClassificationRunRequest,
} from '@guallet/api-client';
import { useGualletClient } from '../GualletClientProvider';
import { useUserScopedMutation } from '../userScopedMutation';

const DECISION_CONNECTIONS_QUERY_KEY = 'decision-connections';
const CLASSIFICATION_STATS_QUERY_KEY = 'classification-stats';
const CLASSIFICATION_RUN_QUERY_KEY = 'classification-run';
const TRANSACTIONS_QUERY_KEY = 'transactions';

export function useDecisionConnection() {
  const client = useGualletClient();
  const query = useQuery({
    queryKey: [DECISION_CONNECTIONS_QUERY_KEY],
    queryFn: () => client.classification.getConnections(),
  });
  return { ...query, connection: query.data?.[0] ?? null };
}

export function useClassificationStats() {
  const client = useGualletClient();
  return useQuery({
    queryKey: [CLASSIFICATION_STATS_QUERY_KEY],
    queryFn: () => client.classification.stats(),
  });
}

/**
 * Polls a classification run until it completes. The inbox is refreshed only
 * when the run has produced new suggestions or finished, so polling does not
 * reload the transaction list every few seconds.
 */
export function useClassificationRun(id?: string) {
  const client = useGualletClient();
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: [CLASSIFICATION_RUN_QUERY_KEY, id],
    queryFn: () => client.classification.getRun(id!),
    enabled: Boolean(id),
    refetchInterval: (q) => (q.state.data?.complete ? false : 2000),
  });

  const lastRefresh = useRef<string>('');
  const suggested = query.data?.suggested;
  const complete = query.data?.complete;
  useEffect(() => {
    if (suggested === undefined) return;
    const marker = `${id}:${suggested}:${complete}`;
    if (marker === lastRefresh.current) return;
    lastRefresh.current = marker;
    if (suggested > 0 || complete) {
      void cache.invalidateQueries({ queryKey: [TRANSACTIONS_QUERY_KEY] });
    }
    if (complete) {
      void cache.invalidateQueries({
        queryKey: [CLASSIFICATION_STATS_QUERY_KEY],
      });
    }
  }, [cache, id, suggested, complete]);

  return query;
}

export function useClassificationMutations() {
  const client = useGualletClient();
  const cache = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: [DECISION_CONNECTIONS_QUERY_KEY] }),
      cache.invalidateQueries({ queryKey: [CLASSIFICATION_STATS_QUERY_KEY] }),
      cache.invalidateQueries({ queryKey: [TRANSACTIONS_QUERY_KEY] }),
    ]);
  };
  const create = useUserScopedMutation({
    mutationFn: (dto: CreateDecisionConnectionRequest) =>
      client.classification.createConnection(dto),
    onSuccess: refresh,
  });
  const update = useUserScopedMutation({
    mutationFn: (dto: UpdateDecisionConnectionRequest) =>
      client.classification.updateConnection(dto),
    onSuccess: refresh,
  });
  const remove = useUserScopedMutation({
    mutationFn: () => client.classification.deleteConnection(),
    onSuccess: refresh,
  });
  const test = useUserScopedMutation({
    mutationFn: (dto?: CreateDecisionConnectionRequest) =>
      client.classification.testConnection(dto),
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: [DECISION_CONNECTIONS_QUERY_KEY],
      });
    },
  });
  const run = useUserScopedMutation({
    mutationFn: (dto: ClassificationRunRequest) =>
      client.classification.run(dto),
  });
  const dismiss = useUserScopedMutation({
    mutationFn: (id: string) => client.classification.dismiss(id),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: [TRANSACTIONS_QUERY_KEY] }),
        cache.invalidateQueries({
          queryKey: [CLASSIFICATION_STATS_QUERY_KEY],
        }),
      ]);
    },
  });
  return { create, update, remove, test, run, dismiss };
}
