import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { useGualletClient } from '../GualletClientProvider';
import {
  AI_CHAT_MESSAGES_QUERY_KEY,
  AI_CHAT_SESSIONS_QUERY_KEY,
} from './useAiChat';

/** How long to wait for the first text: some models think before they write. */
export const AI_CHAT_FIRST_TEXT_TIMEOUT_MS = 5 * 60_000;
/** How long to wait for more text once the reply has started. */
export const AI_CHAT_NEXT_TEXT_TIMEOUT_MS = 90_000;
/** How long the end of a reply waits for the saved messages to load. */
const REFRESH_LIMIT_MS = 5_000;

export class AiChatTimeoutError extends Error {
  constructor() {
    super('The assistant took too long to reply');
  }
}

export type AiChatReplyResult = {
  status: 'replied' | 'stopped' | 'failed';
  error: Error | null;
  /** What arrived of the reply. */
  reply: string;
  /** The saved messages loaded again after the reply ended. */
  isHistoryFresh: boolean;
};

async function readText(
  response: Response,
  onText: (text: string) => void,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    onText(decoder.decode(value, { stream: true }));
  }
}

/**
 * Sends a chat message and exposes the assistant reply as it streams in.
 * On completion the messages query is invalidated so the persisted messages
 * replace the locally streamed text.
 */
export function useAiChatStream() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();
  const [streamingReply, setStreamingReply] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [canAbort, setCanAbort] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async ({
      sessionId,
      content,
    }: {
      sessionId: string;
      content: string;
    }): Promise<AiChatReplyResult> => {
      setError(null);
      setIsStreaming(true);
      setCanAbort(true);
      setStreamingReply('');

      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      // Another message can be sent before this one ends.
      const isCurrent = () => abortControllerRef.current === abortController;
      let hasTimedOut = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const waitForText = (limit: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          hasTimedOut = true;
          abortController.abort();
        }, limit);
      };
      let reply = '';
      let result: Omit<AiChatReplyResult, 'isHistoryFresh' | 'reply'> = {
        status: 'replied',
        error: null,
      };

      try {
        waitForText(AI_CHAT_FIRST_TEXT_TIMEOUT_MS);
        const response = await gualletClient.ai.streamChatMessage({
          sessionId,
          request: { content },
          signal: abortController.signal,
        });

        await readText(response, (chunk) => {
          if (chunk.trim()) waitForText(AI_CHAT_NEXT_TEXT_TIMEOUT_MS);
          reply += chunk;
          setStreamingReply(reply);
        });
        // Some readers finish normally on cancellation, even after partial text.
        if (abortController.signal.aborted) throw new Error('Reply aborted');
        // The model can end without writing anything.
        if (!reply.trim()) throw new Error('The assistant did not reply');
      } catch (streamError) {
        if (hasTimedOut) {
          result = { status: 'failed', error: new AiChatTimeoutError() };
        } else if (abortController.signal.aborted) {
          result = { status: 'stopped', error: null };
        } else {
          result = {
            status: 'failed',
            error:
              streamError instanceof Error
                ? streamError
                : new Error('Failed to send message'),
          };
        }
      }

      clearTimeout(timer);
      if (isCurrent()) {
        setError(result.error);
        setCanAbort(false);
      }

      const messagesKey = [AI_CHAT_MESSAGES_QUERY_KEY, sessionId];
      const countUpdates = () =>
        queryClient.getQueryState(messagesKey)?.dataUpdateCount ?? 0;
      const updatesBefore = countUpdates();
      // Without a connection the messages wait for it, but the chat shouldn't.
      await Promise.race([
        Promise.all([
          queryClient.invalidateQueries({ queryKey: messagesKey }),
          queryClient.invalidateQueries({
            queryKey: [AI_CHAT_SESSIONS_QUERY_KEY],
          }),
        ]),
        new Promise((resolve) => {
          setTimeout(resolve, REFRESH_LIMIT_MS);
        }),
      ]);
      if (isCurrent()) {
        abortControllerRef.current = null;
        setStreamingReply('');
        setIsStreaming(false);
      }
      return {
        ...result,
        reply,
        isHistoryFresh: countUpdates() > updatesBefore,
      };
    },
    [gualletClient, queryClient],
  );

  const abort = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return {
    sendMessage,
    abort,
    /** The reply is still arriving. */
    canAbort,
    streamingReply,
    /** Until the saved messages replace the reply. */
    isStreaming,
    error,
  };
}
