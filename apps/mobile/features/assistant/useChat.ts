import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { ApiError, type AiChatMessageDto } from '@guallet/api-client';
import {
  AI_CHAT_MESSAGES_QUERY_KEY,
  AiChatTimeoutError,
  addTurn,
  findQuestion,
  finishTurn,
  getUnsavedMessages,
  useAiChatMessages,
  useAiChatMutations,
  useAiChatStream,
  useQueryClient,
  type AiChatReplyResult,
  type AiChatTurn,
} from '@guallet/api-react';
import { useToast } from '@guallet/luna-mobile';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { ChatItem } from './components/MessageBubble';

const REFETCH_LIMIT_MS = 10_000;

function getProblem(result: AiChatReplyResult | null): string {
  if (!result) return 'This message has no reply yet.';
  const { status, error } = result;
  if (status === 'stopped') return 'You stopped the reply.';
  if (status === 'replied') {
    return 'The assistant replied, but the reply couldn’t be loaded.';
  }
  if (error instanceof AiChatTimeoutError) {
    return 'The assistant took too long to reply.';
  }
  if (error instanceof ApiError && error.status === 429) {
    return 'You sent too many messages. Wait a minute and try again.';
  }
  return 'The assistant couldn’t reply. Check your connection, and the provider of this agent.';
}

/** A chat with the assistant, made with the first message if it is new. */
export function useChat(initialChatId?: string) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [chatId, setChatId] = useState(initialChatId);
  const [turns, setTurns] = useState<AiChatTurn[]>([]);
  const [result, setResult] = useState<AiChatReplyResult | null>(null);
  const [isSending, setIsSending] = useState(false);
  // The same, for a second press before the next render.
  const isLocked = useRef(false);
  const isOpen = useRef(true);
  const query = useAiChatMessages(chatId);
  const { createChatSessionMutation } = useAiChatMutations();
  const { sendMessage, abort, streamingReply, canAbort } = useAiChatStream();
  const { messages } = query;

  // A reply that goes on after leaving would look missing on the way back, and
  // asking for it again would be paid twice.
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
      abort();
    };
  }, [abort]);

  const unsaved = getUnsavedMessages({
    messages,
    turns,
    sessionId: chatId ?? null,
    streamingReply,
  });
  const items: ChatItem[] = [
    ...messages,
    ...unsaved.map((message, position) => ({
      id: `unsaved-${messages.length + position}`,
      ...message,
    })),
  ];
  const lastItem = items.at(-1);
  const isWaiting = isSending && lastItem?.role === 'user';
  let problem: string | null = null;
  if (!isSending && lastItem?.role === 'user') problem = getProblem(result);

  /** Runs one thing at a time, and resolves to false if it fails. */
  async function run(
    action: () => Promise<boolean>,
    message: string,
  ): Promise<boolean> {
    if (isLocked.current) return false;
    isLocked.current = true;
    setIsSending(true);
    try {
      return await onlineOnly(action);
    } catch (cause) {
      toast.error(changeErrorMessage(cause, message));
      return false;
    } finally {
      isLocked.current = false;
      setIsSending(false);
    }
  }

  async function getReply(
    id: string,
    question: string,
    saved: AiChatMessageDto[],
  ) {
    const sent = addTurn(turns, saved, { sessionId: id, question });
    setTurns(sent);
    setResult(null);
    const reply = await sendMessage({ sessionId: id, content: question });
    setTurns(finishTurn(sent, reply));
    setResult(reply);
    if (reply.status === 'replied') {
      AccessibilityInfo.announceForAccessibility('The assistant replied');
    }
    return { reply, sent };
  }

  /** Resolves to false if the message has to be written again. */
  function send(content: string, agentId?: string): Promise<boolean> {
    return run(async () => {
      let id = chatId;
      if (!id) {
        if (!agentId) throw new Error('Select an agent');
        const chat = await createChatSessionMutation.mutateAsync({ agentId });
        id = chat.id;
        setChatId(id);
      }
      if (!isOpen.current) return true;

      const { reply, sent } = await getReply(id, content, messages);
      const saved = queryClient.getQueryData<AiChatMessageDto[]>([
        AI_CHAT_MESSAGES_QUERY_KEY,
        id,
      ]);
      if (reply.status === 'replied') return true;
      if (saved && findQuestion(saved, sent.at(-1)!) >= 0) return true;
      const isRefused =
        reply.error instanceof ApiError && reply.error.status < 500;
      // The server can have it: it stays on screen, where it can be retried.
      if (!isRefused && !reply.isHistoryFresh) return true;
      // It didn't reach the server.
      setTurns(finishTurn(sent, reply).slice(0, -1));
      setResult(null);
      if (reply.error) toast.error(getProblem(reply));
      return false;
    }, 'Couldn’t send the message. Try again.');
  }

  /** Asks again for the reply to the last message, unless there is one now. */
  function retry(): Promise<boolean> {
    return run(async () => {
      if (!chatId || lastItem?.role !== 'user') return false;
      const { content: question } = lastItem;
      let index = messages.length;
      if (unsaved.length === 0) index -= 1;

      const refreshed = await Promise.race([
        query.refetch(),
        new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), REFETCH_LIMIT_MS);
        }),
      ]);
      if (!refreshed?.data || refreshed.isError) {
        throw new Error('The messages did not load');
      }
      const position = findQuestion(refreshed.data, { question, index });
      const hasReply = position >= 0 && refreshed.data.length > position + 1;
      if (hasReply || !isOpen.current) return true;
      await getReply(chatId, question, refreshed.data);
      return true;
    }, 'Couldn’t check the chat. Try again.');
  }

  return {
    chatId,
    items,
    // A new chat is on screen before it exists on the server.
    isLoading: Boolean(initialChatId) && query.isLoading,
    /** Also without a connection, where the request waits and doesn't fail. */
    isUnavailable: Boolean(initialChatId) && !query.data,
    refetch: () => void query.refetch(),
    isSending,
    isWaiting,
    problem,
    canStop: canAbort,
    stop: abort,
    send,
    retry: () => void retry(),
  };
}
