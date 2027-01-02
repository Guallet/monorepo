import { describe, expect, it } from 'vitest';
import { addTurn, getUnsavedMessages } from './pendingTurns';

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
    expect(getUnsavedMessages(messages, turns, 'a')).toEqual(expected);
  });

  it('ignores an older question like it, and other chats', () => {
    const messages = [user('Yes'), assistant('Old')];
    expect(getUnsavedMessages(messages, [turn('Yes', '', 2)], 'a')).toEqual([
      user('Yes'),
    ]);
    expect(getUnsavedMessages([], turns, 'b')).toEqual([]);
  });
});

it('shows a question that is tried again once', () => {
  const question = { sessionId: 'a', question: 'Yes' };
  const retried = addTurn([turn('Yes', '')], [], question);
  expect(retried).toEqual([turn('Yes', '')]);

  const turns = addTurn([], [user('Yes')], question);
  expect(getUnsavedMessages([user('Yes')], turns, 'a')).toEqual([]);
});
