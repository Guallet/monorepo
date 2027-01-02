import { describe, expect, it } from 'vitest';
import { addTurn, finishTurn, getUnsavedMessages } from './pendingTurns';

const user = (content: string) => ({ role: 'user' as const, content });
const assistant = (content: string) => ({
  role: 'assistant' as const,
  content,
});
const turn = (question: string, reply: string, index = 0) => ({
  sessionId: 'a',
  question,
  reply,
  index,
});

const unsaved = (
  messages: Parameters<typeof getUnsavedMessages>[0]['messages'],
  turns: ReturnType<typeof turn>[],
  sessionId = 'a',
  streamingReply = '',
) => getUnsavedMessages({ messages, turns, sessionId, streamingReply });

describe('getUnsavedMessages', () => {
  const turns = [turn('Yes', 'One'), turn('Yes', 'Two')];

  it.each([
    [[], [user('Yes'), assistant('One'), user('Yes'), assistant('Two')]],
    [[user('Yes')], [assistant('One'), user('Yes'), assistant('Two')]],
    [
      [user('Yes'), assistant('One')],
      [user('Yes'), assistant('Two')],
    ],
    [[user('Yes'), assistant('One'), user('Yes'), assistant('Two')], []],
  ])('adds what %j does not have', (messages, expected) => {
    expect(unsaved(messages, turns)).toEqual(expected);
  });

  it('adds what arrives to the last one', () => {
    expect(
      unsaved([], [turn('Yes', 'One'), turn('No', '')], 'a', 'Tw'),
    ).toEqual([user('Yes'), assistant('One'), user('No'), assistant('Tw')]);
  });

  it('ignores an older question like it, and other chats', () => {
    const messages = [user('Yes'), assistant('Old')];
    expect(unsaved(messages, [turn('Yes', '', 2)])).toEqual([user('Yes')]);
    expect(unsaved([], turns, 'b')).toEqual([]);
  });
});

it('shows a question that is tried again once', () => {
  const question = { sessionId: 'a', question: 'Yes' };
  const retried = addTurn([turn('Yes', '')], [], question);
  expect(retried).toEqual([turn('Yes', '')]);

  const turns = addTurn([], [user('Yes')], question);
  expect(unsaved([user('Yes')], turns)).toEqual([]);
});

it('keeps a whole reply until the saved messages are loaded', () => {
  const turns = [turn('Yes', '')];
  const result = {
    status: 'replied' as const,
    error: null,
    reply: 'One',
    isHistoryFresh: false,
  };
  expect(finishTurn(turns, result)).toEqual([turn('Yes', 'One')]);
  expect(finishTurn(turns, { ...result, status: 'stopped' })).toEqual(turns);
  expect(finishTurn(turns, { ...result, isHistoryFresh: true })).toEqual([]);
});
