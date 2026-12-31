import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { ApiError } from '@guallet/api-client';
import {
  AiChatTimeoutError,
  useAiChatMessages,
  useAiChatMutations,
  useAiChatStream,
} from '@guallet/api-react';
import { useToast } from '@guallet/luna-mobile';
import { useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { ChatItem } from './components/MessageBubble';

/** The last message sent, until the server returns it with its reply. */
interface SentMessage {
  content: string;
  /** Its place in the chat. */
  index: number;
}

function getProblem(error: Error | null, result: SendResult | null): string {
  if (error instanceof AiChatTimeoutError) {
    return 'The assistant took too long to reply.';
  }
  if (error instanceof ApiError && error.status === 429) {
    return 'You sent too many messages. Wait a minute and try again.';
  }
  if (error) {
    return 'The assistant couldn’t reply. Check your connection, and the provider of this agent.';
  }
  if (result === 'replied') {
    return 'The assistant replied, but the reply couldn’t be loaded.';
  }
  if (result === 'stopped') return 'You stopped the reply.';
  return 'This message has no reply yet.';
}

type SendResult = 'replied' | 'stopped';

/** A chat with the assistant, made with the first message if it is new. */
export function useChat(initialChatId?: string) {
  const toast = useToast();
  const [chatId, setChatId] = useState(initialChatId);
  const [sent, setSent] = useState<SentMessage | null>(null);
  const [result, setResult] = useState<SendResult | null>(null);
  const [isSending, setIsSending] = useState(false);
  // The same, for a second press before the next render.
  const isLocked = useRef(false);
  const query = useAiChatMessages(chatId);
  const { createChatSessionMutation } = useAiChatMutations();
  const { sendMessage, abort, streamingReply, isStreaming, error } =
    useAiChatStream();
  const { messages } = query;

  const items: ChatItem[] = [...messages];
  if (sent && messages.length <= sent.index) {
    items.push({ id: 'sent', role: 'user', content: sent.content });
  }
  const isReplySaved = sent !== null && messages.length > sent.index + 1;
  if (streamingReply && !isReplySaved) {
    items.push({ id: 'reply', role: 'assistant', content: streamingReply });
  }
  const lastItem = items.at(-1);
  const isWaiting = isSending && lastItem?.role === 'user';
  let problem: string | null = null;
  if (!isSending && lastItem?.role === 'user') {
    problem = getProblem(error, result);
  }

  /** Resolves to whether the message is in the chat, with or without a reply. */
  async function send(
    content: string,
    index: number,
    agentId?: string,
  ): Promise<boolean> {
    if (isLocked.current) return false;
    isLocked.current = true;
    setIsSending(true);
    try {
      const id = await onlineOnly(async () => {
        if (chatId) return chatId;
        if (!agentId) throw new Error('Select an agent');
        const chat = await createChatSessionMutation.mutateAsync({ agentId });
        setChatId(chat.id);
        return chat.id;
      });
      setSent({ content, index });
      setResult(null);
      const hasReplied = await sendMessage({ sessionId: id, content });
      // An error, if there was one, says more than this.
      setResult(hasReplied ? 'replied' : 'stopped');
      if (hasReplied) {
        AccessibilityInfo.announceForAccessibility('The assistant replied');
      }
      return true;
    } catch (cause) {
      toast.error(
        changeErrorMessage(cause, 'Couldn’t send the message. Try again.'),
      );
      return false;
    } finally {
      isLocked.current = false;
      setIsSending(false);
    }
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
    canStop: isStreaming,
    stop: abort,
    send: (content: string, agentId?: string) =>
      send(content, items.length, agentId),
    /** Sends the last message again. The server doesn't store it twice. */
    retry: () => {
      if (lastItem?.role !== 'user') return;
      void send(lastItem.content, items.length - 1);
    },
  };
}
