import type { AiChatMessageDto } from '@guallet/api-client';

/** A question and its reply, until the saved messages have them. */
export interface PendingTurn {
  sessionId: string;
  question: string;
  reply: string;
  /** The first place among the saved messages where the question can be. */
  index: number;
}

type ChatMessage = Pick<AiChatMessageDto, 'role' | 'content'>;

/** Adds a question. It replaces the same one that got no reply: a new try. */
export function addTurn(
  turns: PendingTurn[],
  messages: ChatMessage[],
  { sessionId, question }: Pick<PendingTurn, 'sessionId' | 'question'>,
): PendingTurn[] {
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

/** The messages of a chat that the saved ones don't have yet. */
export function getUnsavedMessages(
  messages: ChatMessage[],
  turns: PendingTurn[],
  sessionId: string | null,
): ChatMessage[] {
  const unsaved: ChatMessage[] = [];
  let next = 0;
  for (const turn of turns) {
    if (turn.sessionId !== sessionId) continue;
    const from = Math.max(next, turn.index);
    const position = messages.findIndex(
      ({ role, content }, place) =>
        place >= from && role === 'user' && content === turn.question,
    );
    if (position < 0) {
      unsaved.push({ role: 'user', content: turn.question });
    } else {
      next = position + 1;
    }
    const isReplySaved = position >= 0 && messages.length > position + 1;
    if (turn.reply && !isReplySaved) {
      unsaved.push({ role: 'assistant', content: turn.reply });
    }
  }
  return unsaved;
}
