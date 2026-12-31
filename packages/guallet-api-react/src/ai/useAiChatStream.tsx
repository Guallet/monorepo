import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { useGualletClient } from '../GualletClientProvider';
import {
  AI_CHAT_MESSAGES_QUERY_KEY,
  AI_CHAT_SESSIONS_QUERY_KEY,
} from './useAiChat';

/** Time without receiving anything after which a reply is given up. */
export const AI_CHAT_TIMEOUT_MS = 90_000;

export class AiChatTimeoutError extends Error {
  constructor() {
    super('The assistant took too long to reply');
  }
}

/**
 * Sends a chat message and exposes the assistant reply as it streams in.
 * On completion the messages query is invalidated so the persisted messages
 * replace the locally streamed text.
 *
 * `sendMessage` resolves to whether the assistant replied. When its provider
 * fails, the server only closes the stream, so an empty reply is an error.
 */
export function useAiChatStream() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();
  const [streamingReply, setStreamingReply] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async ({ sessionId, content }: { sessionId: string; content: string }) => {
      setError(null);
      setIsStreaming(true);
      setStreamingReply('');

      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      let hasTimedOut = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const waitForMore = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          hasTimedOut = true;
          abortController.abort();
        }, AI_CHAT_TIMEOUT_MS);
      };
      let hasReply = false;

      try {
        waitForMore();
        const response = await gualletClient.ai.streamChatMessage({
          sessionId,
          request: { content },
          signal: abortController.signal,
        });

        const reader = response.body?.getReader();
        if (reader) {
          const decoder = new TextDecoder();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            waitForMore();
            const chunk = decoder.decode(value, { stream: true });
            hasReply ||= chunk.length > 0;
            setStreamingReply((previous) => previous + chunk);
          }
        }
        if (!hasReply) throw new Error('The assistant did not reply');
        return true;
      } catch (streamError) {
        if (hasTimedOut) {
          setError(new AiChatTimeoutError());
        } else if (!abortController.signal.aborted) {
          setError(
            streamError instanceof Error
              ? streamError
              : new Error('Failed to send message'),
          );
        }
        return false;
      } finally {
        clearTimeout(timer);
        abortControllerRef.current = null;
        await queryClient.invalidateQueries({
          queryKey: [AI_CHAT_MESSAGES_QUERY_KEY, sessionId],
        });
        await queryClient.invalidateQueries({
          queryKey: [AI_CHAT_SESSIONS_QUERY_KEY],
        });
        setIsStreaming(false);
        setStreamingReply('');
      }
    },
    [gualletClient, queryClient],
  );

  const abort = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return { sendMessage, abort, streamingReply, isStreaming, error };
}
