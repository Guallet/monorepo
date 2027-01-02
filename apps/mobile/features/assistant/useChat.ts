import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { ApiError, type AiChatMessageDto } from '@guallet/api-client';
import {
  AI_CHAT_MESSAGES_QUERY_KEY,
  AiChatTimeoutError,
  useAiChatMessages,
  useAiChatMutations,
  useAiChatStream,
  useQueryClient,
  type AiChatReplyResult,
} from '@guallet/api-react';
import { useToast } from '@guallet/luna-mobile';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { ChatItem } from './components/MessageBubble';

const REFETCH_LIMIT_MS = 10_000;

/** The last message sent, until the server returns it with its reply. */
interface SentMessage {
  content: string;
  /** Its place among the messages of the server. */
  index: number;
}

/** Where the server has the message, or -1. Others can come from another device. */
function findSent(
  messages: AiChatMessageDto[],
  { content, index }: SentMessage,
) {
  return messages.findIndex(
    (message, position) =>
      position >= index &&
      message.role === 'user' &&
      message.content === content,
  );
}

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
  const [sent, setSent] = useState<SentMessage | null>(null);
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

  const items: ChatItem[] = [...messages];
  let sentPosition = -1;
  if (sent) sentPosition = findSent(messages, sent);
  if (sent && sentPosition < 0) {
    items.push({ id: 'sent', role: 'user', content: sent.content });
  }
  const isReplySaved = sentPosition >= 0 && messages.length > sentPosition + 1;
  if (streamingReply && !isReplySaved) {
    items.push({ id: 'reply', role: 'assistant', content: streamingReply });
  }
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

  async function getReply(id: string, message: SentMessage) {
    setSent(message);
    setResult(null);
    const reply = await sendMessage({
      sessionId: id,
      content: message.content,
    });
    setResult(reply);
    if (reply.status === 'replied') {
      AccessibilityInfo.announceForAccessibility('The assistant replied');
    }
    return reply;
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

      let index = messages.length;
      const last = messages.at(-1);
      // The server takes it as another try, and doesn't store it twice.
      if (last?.role === 'user' && last.content === content) index -= 1;
      const message = { content, index };
      const reply = await getReply(id, message);
      const saved = queryClient.getQueryData<AiChatMessageDto[]>([
        AI_CHAT_MESSAGES_QUERY_KEY,
        id,
      ]);
      if (reply.status === 'replied') return true;
      if (saved && findSent(saved, message) >= 0) return true;
      const isRefused =
        reply.error instanceof ApiError && reply.error.status < 500;
      // The server can have it: it stays on screen, where it can be retried.
      if (!isRefused && !reply.isHistoryFresh) return true;
      // It didn't reach the server.
      setSent(null);
      setResult(null);
      if (reply.error) toast.error(getProblem(reply));
      return false;
    }, 'Couldn’t send the message. Try again.');
  }

  /** Asks again for the reply to the last message, unless there is one now. */
  function retry(): Promise<boolean> {
    return run(async () => {
      if (!chatId || lastItem?.role !== 'user') return false;
      let index = messages.length;
      if (lastItem.id !== 'sent') index -= 1;

      const refreshed = await Promise.race([
        query.refetch(),
        new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), REFETCH_LIMIT_MS);
        }),
      ]);
      if (!refreshed?.data || refreshed.isError) {
        throw new Error('The messages did not load');
      }
      const position = findSent(refreshed.data, {
        content: lastItem.content,
        index,
      });
      const hasReply = position >= 0 && refreshed.data.length > position + 1;
      if (hasReply || !isOpen.current) return true;
      index = position;
      if (position < 0) index = refreshed.data.length;
      // The server doesn't store the message twice if it has no reply.
      await getReply(chatId, { content: lastItem.content, index });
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
