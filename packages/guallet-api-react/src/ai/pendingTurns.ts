import type { AiChatMessageDto } from '@guallet/api-client';
import type { AiChatReplyResult } from './useAiChatStream';

/** A question and its reply, until the saved messages have them. */
export interface AiChatTurn {
  sessionId: string;
  question: string;
  /** Only a whole one: what arrives is added by `getUnsavedMessages`. */
  reply: string;
  /** The first place among the saved messages where the question can be. */
  index: number;
}

type ChatMessage = Pick<AiChatMessageDto, 'role' | 'content'>;

/** Where the saved messages have the question, or -1. */
export function findQuestion(
  messages: ChatMessage[],
  { question, index }: Pick<AiChatTurn, 'question' | 'index'>,
): number {
  // Others can come from another device.
  return messages.findIndex(
    ({ role, content }, place) =>
      place >= index && role === 'user' && content === question,
  );
}

/** Adds a question. It replaces the same one that got no reply: a new try. */
export function addTurn(
  turns: AiChatTurn[],
  messages: ChatMessage[],
  { sessionId, question }: Pick<AiChatTurn, 'sessionId' | 'question'>,
): AiChatTurn[] {
  const last = messages.at(-1);
  // The server takes it as another try too, and doesn't save it twice.
  const isSavedWithoutReply =
    last?.role === 'user' && last.content === question;
  const index = isSavedWithoutReply ? messages.length - 1 : messages.length;
  const others = turns.filter(
    (turn) =>
      turn.sessionId !== sessionId || turn.question !== question || turn.reply,
  );
  return [...others, { sessionId, question, reply: '', index }];
}

/** What is still to show of the turns when the reply to the last one ends. */
export function finishTurn(
  turns: AiChatTurn[],
  { status, reply, isHistoryFresh }: AiChatReplyResult,
): AiChatTurn[] {
  const last = turns.at(-1);
  if (!last) return turns;
  if (isHistoryFresh) {
    return turns.filter((turn) => turn.sessionId !== last.sessionId);
  }
  // Without the saved messages, a reply is only here. Half a one isn't saved.
  if (status !== 'replied') return turns;
  return [...turns.slice(0, -1), { ...last, reply }];
}

/** The messages of a chat that the saved ones don't have yet. */
export function getUnsavedMessages({
  messages,
  turns,
  sessionId,
  streamingReply,
}: {
  messages: ChatMessage[];
  turns: AiChatTurn[];
  sessionId: string | null;
  /** What has arrived of the reply to the last turn. */
  streamingReply: string;
}): ChatMessage[] {
  const unsaved: ChatMessage[] = [];
  let next = 0;
  for (const turn of turns) {
    if (turn.sessionId !== sessionId) continue;
    const index = Math.max(next, turn.index);
    const position = findQuestion(messages, { ...turn, index });
    if (position < 0) {
      unsaved.push({ role: 'user', content: turn.question });
    } else {
      next = position + 1;
    }
    const reply = (turn === turns.at(-1) && streamingReply) || turn.reply;
    const isReplySaved = position >= 0 && messages.length > position + 1;
    if (reply && !isReplySaved) {
      unsaved.push({ role: 'assistant', content: reply });
    }
  }
  return unsaved;
}
