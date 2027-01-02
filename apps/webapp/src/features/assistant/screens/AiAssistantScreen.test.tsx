// @vitest-environment jsdom
import { renderScreen } from '@/test/renderScreen';
import { act, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AiAssistantScreen } from './AiAssistantScreen';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => undefined,
}));

const agent = { id: 'agent', name: 'Coach', modelName: null };
const session = { id: 'chat', agentId: 'agent', title: 'Chat' };
const saved = [
  { id: 'm1', role: 'user', content: 'How much did I save?' },
  { id: 'm2', role: 'assistant', content: 'You saved £20.' },
];

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

it('keeps the question and the reply until the saved messages load', async () => {
  const getChatMessages = vi.fn().mockResolvedValue([]);
  const { user, queryClient } = await renderScreen(<AiAssistantScreen />, {
    ai: {
      getAgents: vi.fn().mockResolvedValue([agent]),
      getChatSessions: vi.fn().mockResolvedValue([session]),
      getChatMessages,
      createChatSession: vi.fn().mockResolvedValue(session),
      streamChatMessage: vi.fn(async () => {
        getChatMessages.mockRejectedValue(new Error('Offline'));
        return new Response(saved[1].content);
      }),
    },
  });
  const count = (text: string) => screen.queryAllByText(text).length;

  const composer = await screen.findByPlaceholderText(
    'Ask about your finances...',
  );
  await waitFor(() => expect(composer).toHaveProperty('disabled', false));
  await user.type(composer, saved[0].content);
  await user.keyboard('{Enter}');
  await waitFor(() =>
    expect(
      queryClient.getQueryState(['ai-chat-messages', 'chat']),
    ).toMatchObject({ status: 'error', fetchStatus: 'idle' }),
  );
  expect(count(saved[0].content)).toBe(1);
  expect(count(saved[1].content)).toBe(1);

  getChatMessages.mockResolvedValue(saved);
  await act(() => queryClient.refetchQueries());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(count(saved[0].content)).toBe(1);
  expect(count(saved[1].content)).toBe(1);
});
