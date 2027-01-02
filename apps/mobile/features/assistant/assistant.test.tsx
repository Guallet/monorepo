import { ApiError, type GualletClient } from '@guallet/api-client';
import {
  AI_CHAT_FIRST_TEXT_TIMEOUT_MS,
  AI_CHAT_NEXT_TEXT_TIMEOUT_MS,
  GualletClientProvider,
  onlineManager,
  useAiChatStream,
} from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactElement, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type ListProps = {
  data: { id: string }[];
  renderItem: (row: { item: { id: string } }) => ReactNode;
  ListEmptyComponent?: ReactNode;
  ListHeaderComponent?: ReactNode;
};
type Action = { text: string; onPress?: () => void };

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  announce: vi.fn(),
  back: vi.fn(),
  dismissTo: vi.fn(),
  preventRemove: vi.fn(),
  push: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('react-native', async () => {
  const { Fragment, createElement } = await import('react');
  const FlatList = ({
    data,
    renderItem,
    ListEmptyComponent,
    ListHeaderComponent,
  }: ListProps) =>
    createElement(
      'list',
      {},
      createElement(Fragment, { key: 'header' }, ListHeaderComponent),
      ...data.map((item) =>
        createElement(Fragment, { key: item.id }, renderItem({ item })),
      ),
      data.length === 0 &&
        createElement(Fragment, { key: 'empty' }, ListEmptyComponent),
    );
  return {
    AccessibilityInfo: { announceForAccessibility: mocks.announce },
    ActivityIndicator: 'activity-indicator',
    FlatList,
    Keyboard: { dismiss: vi.fn() },
    Pressable: 'pressable',
    RefreshControl: 'refresh-control',
    StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
    Text: 'text',
    View: 'view',
  };
});
vi.mock('react-native-keyboard-controller', () => ({
  KeyboardAvoidingView: 'keyboard-avoiding-view',
}));
vi.mock('expo-router', () => {
  const router = {
    back: mocks.back,
    dismissTo: mocks.dismissTo,
    push: mocks.push,
  };
  return { useRouter: () => router };
});
vi.mock('expo-router/react-navigation', () => ({
  usePreventRemove: mocks.preventRemove,
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useAlert: () => mocks.alert,
    useTheme: () => DefaultTheme,
    useToast: () => mocks.toast,
    Button: 'luna-button',
    KeyboardAwareScrollView: 'scroll-view',
    Stack: 'stack',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/luna-mobile/icons', () => ({
  ChevronRightIcon: 'icon',
  MoreIcon: 'icon',
}));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/components/ui/SelectionSheet', () => ({
  SelectionSheet: 'selection-sheet',
}));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ dateFormat: 'DD/MM/YYYY' }),
}));

import { ChatDetailsScreen } from './screens/ChatDetailsScreen';
import { ChatListScreen } from './screens/ChatListScreen';
import { ChatScreen } from './screens/ChatScreen';

const chat = {
  id: 'chat',
  agentId: 'coach',
  agentName: 'Coach',
  title: 'Food spending',
  // Noon on the phone, as the list shows its day.
  createdAt: new Date(2026, 11, 30, 12).toISOString(),
  updatedAt: new Date(2026, 11, 30, 12).toISOString(),
};
const agents = [
  { id: 'coach', name: 'Coach' },
  { id: 'analyst', name: 'Analyst' },
];
const message = (role: string, content: string) => ({
  id: `${role}-${content}`,
  role,
  content,
});

const api = {
  ai: {
    createChatSession: vi.fn(),
    deleteChatSession: vi.fn(),
    getAgents: vi.fn(),
    getChatMessages: vi.fn(),
    getChatSessions: vi.fn(),
    streamChatMessage: vi.fn(),
    updateChatSession: vi.fn(),
  },
};

/** A reply that the test writes piece by piece. */
function openReply(closeOnAbort = false) {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start: (value) => {
      controller = value;
    },
  });
  api.ai.streamChatMessage.mockImplementationOnce(
    ({ signal }: { signal: AbortSignal }) => {
      signal.addEventListener('abort', () =>
        closeOnAbort
          ? controller.close()
          : controller.error(new Error('aborted')),
      );
      return Promise.resolve({ body });
    },
  );
  return {
    write: (text: string) =>
      act(async () => controller.enqueue(new TextEncoder().encode(text))),
    close: () => act(async () => controller.close()),
    fail: () => act(async () => controller.error(new Error('cut'))),
  };
}

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
let queryClient: QueryClient;

const show = (screen: ReactElement) =>
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api as unknown as GualletClient}>
          {screen}
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
const text = () => JSON.stringify(renderer.toJSON());
const until = (check: () => void) =>
  act(async () => {
    await vi.waitFor(check);
  });
const untilText = (value: string) =>
  until(() => expect(text()).toContain(value));
const button = (label: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(({ props }) => props.children === label)!;
const press = (label: string) => act(async () => button(label).props.onClick());
const input = () => renderer.root.findByType(host('text-input'));
const write = (value: string) =>
  act(async () => input().props.onChangeText(value));
/** The messages from the first to the last one. */
const bubbles = () =>
  renderer.root
    .findAll(
      ({ type, props }) => type === host('text') && props.selectable === true,
    )
    .map(({ props }) => props.accessibilityLabel)
    .reverse();

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  api.ai.getAgents.mockResolvedValue(agents);
  api.ai.getChatSessions.mockResolvedValue([chat]);
  api.ai.getChatMessages.mockResolvedValue([]);
  api.ai.createChatSession.mockResolvedValue(chat);
});
afterEach(() => {
  act(() => renderer.unmount());
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('lists the chats and opens one', async () => {
  show(<ChatListScreen />);
  await untilText('Food spending');
  expect(text()).toContain('Coach · 30/12/2026');
  act(() => renderer.root.findByType(host('pressable')).props.onPress());
  expect(mocks.push).toHaveBeenCalledWith('/assistant/chat');
  await press('New chat');
  expect(mocks.push).toHaveBeenCalledWith('/assistant/new');
});

it('tells chats that did not load from having none', async () => {
  onlineManager.setOnline(false);
  show(<ChatListScreen />);
  await untilText('Couldn’t load your chats');

  api.ai.getChatSessions.mockResolvedValue([]);
  act(() => onlineManager.setOnline(true));
  await untilText('No chats yet');
});

it('makes the chat with its first message and shows the reply as it arrives', async () => {
  const reply = openReply();
  show(<ChatScreen />);
  await untilText('Ask about your finances');
  act(() =>
    renderer.root.findByType(host('selection-sheet')).props.onSelect('analyst'),
  );
  await write('  Where did I spend most?  ');
  await press('Send');
  expect(api.ai.createChatSession).toHaveBeenCalledWith({ agentId: 'analyst' });
  expect(api.ai.streamChatMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      sessionId: 'chat',
      request: { content: 'Where did I spend most?' },
    }),
  );
  expect(input().props.value).toBe('');
  expect(text()).toContain('Waiting for the reply');

  await reply.write('On ');
  await reply.write('food.');
  expect(bubbles()).toEqual([
    'You: Where did I spend most?',
    'Assistant: On food.',
  ]);

  api.ai.getChatMessages.mockResolvedValue([
    message('user', 'Where did I spend most?'),
    message('assistant', 'On food.'),
  ]);
  await reply.close();
  await until(() => expect(button('Send')).toBeDefined());
  expect(bubbles()).toEqual([
    'You: Where did I spend most?',
    'Assistant: On food.',
  ]);
  expect(text()).not.toContain('Try again');
  expect(mocks.announce).toHaveBeenCalledWith('The assistant replied');
});

it('does not announce a partial reply when abort closes the reader normally', async () => {
  const reply = openReply(true);
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  await reply.write('Part');
  api.ai.getChatMessages.mockResolvedValue([message('user', 'Hello')]);
  await press('Stop');
  await untilText('You stopped the reply.');
  expect(mocks.announce).not.toHaveBeenCalled();
});

it('stops a reply, and can ask for it again without writing it twice', async () => {
  const question = message('user', 'Where did I spend most?');
  openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write(question.content);
  await press('Send');
  api.ai.getChatMessages.mockResolvedValue([question]);
  await press('Stop');
  await untilText('You stopped the reply.');
  expect(bubbles()).toEqual(['You: Where did I spend most?']);

  const reply = openReply();
  await press('Try again');
  expect(api.ai.streamChatMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({ request: { content: question.content } }),
  );
  await reply.write('On food.');
  expect(bubbles()).toEqual([
    'You: Where did I spend most?',
    'Assistant: On food.',
  ]);
});

it('says why there is no reply', async () => {
  api.ai.getChatMessages.mockResolvedValue([message('user', 'Hello')]);
  show(<ChatScreen chatId="chat" />);
  await untilText('This message has no reply yet.');

  // The provider failed: the server only closes the stream.
  const empty = openReply();
  await press('Try again');
  await empty.close();
  await untilText('The assistant couldn’t reply.');

  api.ai.streamChatMessage.mockRejectedValueOnce(new ApiError('', 429));
  await press('Try again');
  await untilText('You sent too many messages.');
});

it('gives up a reply that stops arriving', async () => {
  const wait = (time: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(time);
    });
  const reply = openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  api.ai.getChatMessages.mockResolvedValue([message('user', 'Hello')]);
  vi.useFakeTimers();
  await press('Send');
  await reply.write(' ');
  await wait(AI_CHAT_FIRST_TEXT_TIMEOUT_MS - 1);
  await reply.write('On ');
  await wait(AI_CHAT_NEXT_TEXT_TIMEOUT_MS - 1);
  await reply.write(' ');
  expect(text()).not.toContain('took too long');
  await wait(1);
  expect(text()).toContain('The assistant took too long to reply.');
});

it('does not take half a reply for a whole one', async () => {
  const reply = openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  await reply.write('On ');
  api.ai.getChatMessages.mockResolvedValue([message('user', 'Hello')]);
  await reply.fail();
  await untilText('The assistant couldn’t reply.');
  expect(bubbles()).toEqual(['You: Hello']);
  expect(mocks.announce).not.toHaveBeenCalled();
});

it('gives back a message that the server did not store', async () => {
  api.ai.streamChatMessage.mockRejectedValueOnce(new ApiError('', 429));
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  await until(() => expect(input().props.value).toBe('Hello'));
  expect(bubbles()).toEqual([]);
  expect(mocks.toast.error).toHaveBeenCalledWith(
    'You sent too many messages. Wait a minute and try again.',
  );
});

it('gives back a message even if another device wrote in the chat', async () => {
  api.ai.streamChatMessage.mockRejectedValueOnce(new ApiError('', 429));
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  api.ai.getChatMessages.mockResolvedValue([message('user', 'From the web')]);
  await press('Send');
  await until(() => expect(input().props.value).toBe('Hello'));
  expect(bubbles()).toEqual(['You: From the web']);
});

it('keeps a question that the server can have', async () => {
  const reply = openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  vi.useFakeTimers();
  act(() => onlineManager.setOnline(false));
  await reply.fail();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5_000);
  });
  expect(bubbles()).toEqual(['You: Hello']);
  expect(text()).toContain('The assistant couldn’t reply.');
  expect(button('Try again')).toBeDefined();
  expect(input().props.value).toBe('');
});

it('does not send or cut text over the limit', async () => {
  const question = 'a'.repeat(4000);
  let refuse = (_error: Error) => {};
  api.ai.streamChatMessage.mockReturnValueOnce(
    new Promise((_resolve, reject) => (refuse = reject)),
  );
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write(question);
  await press('Send');
  await write('Next');
  await act(async () => refuse(new ApiError('', 429)));
  await until(() => expect(input().props.value).toBe(`${question}\n\nNext`));
  expect(input().props).toMatchObject({
    error: 'Use up to 4,000 characters.',
    maxLength: undefined,
  });
  expect(button('Send').props.disabled).toBe(true);
  await write(question);
  expect(input().props).toMatchObject({ error: null, maxLength: 4000 });
  expect(button('Send').props.disabled).toBe(false);
});

it('keeps the reply to a second message when the first one ends', async () => {
  const seen = vi.fn<(stream: ReturnType<typeof useAiChatStream>) => void>();
  const stream = () => seen.mock.lastCall![0];
  function Probe() {
    seen(useAiChatStream());
    return null;
  }
  // The messages of the first chat take longer to load than the second reply.
  let load = (_messages: unknown[]) => {};
  show(<Probe />);
  const original = queryClient.invalidateQueries.bind(queryClient);
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(
    (filters, options) =>
      filters?.queryKey?.[1] === 'first'
        ? new Promise((resolve) => (load = () => resolve()))
        : original(filters, options),
  );
  const first = openReply();
  const second = openReply();
  let firstEnd!: Promise<unknown>;
  act(() => {
    firstEnd = stream().sendMessage({ sessionId: 'first', content: 'A' });
  });
  await first.write('Reply A');
  await first.close();
  // Busy, but with nothing to stop.
  expect(stream()).toMatchObject({ isStreaming: true, canAbort: false });

  act(() => {
    void stream().sendMessage({ sessionId: 'second', content: 'B' });
  });
  await second.write('Reply B');
  await act(async () => {
    load([]);
    await firstEnd;
  });
  expect(stream()).toMatchObject({
    streamingReply: 'Reply B',
    isStreaming: true,
    canAbort: true,
  });
});

it('loads a reply that was saved instead of asking for it again', async () => {
  api.ai.getChatMessages.mockResolvedValue([message('user', 'Hello')]);
  show(<ChatScreen chatId="chat" />);
  await untilText('This message has no reply yet.');
  api.ai.getChatMessages.mockResolvedValue([
    message('user', 'Hello'),
    message('assistant', 'Hi'),
  ]);
  await press('Try again');
  await until(() => expect(bubbles()).toEqual(['You: Hello', 'Assistant: Hi']));
  expect(api.ai.streamChatMessage).not.toHaveBeenCalled();
});

it('writes a question once when it is sent again by hand', async () => {
  api.ai.getChatMessages.mockResolvedValue([message('user', 'Hello')]);
  openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('This message has no reply yet.');
  await write('Hello');
  await press('Send');
  expect(bubbles()).toEqual(['You: Hello']);
  await press('Stop');
  await untilText('You stopped the reply.');
  expect(bubbles()).toEqual(['You: Hello']);
});

it('keeps replies on screen until the saved ones load', async () => {
  const reply = openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  await reply.write('On food.');
  vi.useFakeTimers();
  act(() => onlineManager.setOnline(false));
  await reply.close();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5_000);
  });
  const firstTurn = ['You: Hello', 'Assistant: On food.'];
  expect(bubbles()).toEqual(firstTurn);
  expect(text()).not.toContain('Try again');
  vi.useRealTimers();
  act(() => onlineManager.setOnline(true));

  // Neither does the next message drop what is only here.
  api.ai.getChatMessages.mockRejectedValue(new Error('Offline'));
  const next = openReply();
  await write('And in June?');
  await press('Send');
  await next.write('£5.');
  await next.close();
  await until(() => expect(button('Send')).toBeDefined());
  const secondTurn = ['You: And in June?', 'Assistant: £5.'];
  expect(bubbles()).toEqual([...firstTurn, ...secondTurn]);

  api.ai.getChatMessages.mockResolvedValue([
    message('user', 'Hello'),
    message('assistant', 'On food.'),
    message('user', 'And in June?'),
    message('assistant', '£5.'),
  ]);
  await act(() => queryClient.refetchQueries());
  expect(bubbles()).toEqual([...firstTurn, ...secondTurn]);
});

it('stops the reply on leaving the chat', async () => {
  openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  const { signal } = api.ai.streamChatMessage.mock.calls[0][0] as {
    signal: AbortSignal;
  };
  expect(signal.aborted).toBe(false);
  act(() => renderer.unmount());
  expect(signal.aborted).toBe(true);
});

it('keeps what was written if the chat could not be made', async () => {
  api.ai.createChatSession.mockRejectedValueOnce(new Error('down'));
  show(<ChatScreen />);
  await untilText('Ask about your finances');
  await write('Hello');
  await press('Send');
  await until(() => expect(input().props.value).toBe('Hello'));
  expect(mocks.toast.error).toHaveBeenCalled();
  expect(api.ai.streamChatMessage).not.toHaveBeenCalled();
});

it('sends a message once when the button is pressed twice', async () => {
  const reply = openReply();
  show(<ChatScreen chatId="chat" />);
  await untilText('Ask about your finances');
  await write('Hello');
  await act(async () => {
    const { onClick } = button('Send').props;
    onClick();
    onClick();
  });
  expect(input().props.value).toBe('');
  await reply.write('Hi');
  api.ai.getChatMessages.mockResolvedValue([
    message('user', 'Hello'),
    message('assistant', 'Hi'),
  ]);
  await reply.close();
  await until(() => expect(button('Send')).toBeDefined());
  expect(input().props.value).toBe('');
  expect(api.ai.streamChatMessage).toHaveBeenCalledOnce();
});

it('needs an agent to start a chat', async () => {
  api.ai.getAgents.mockResolvedValue([]);
  show(<ChatScreen />);
  await untilText('No agents yet');
  expect(renderer.root.findAllByType(host('text-input'))).toHaveLength(0);
});

it('renames a chat', async () => {
  api.ai.updateChatSession.mockResolvedValue(chat);
  show(<ChatDetailsScreen chatId="chat" />);
  await until(() => expect(input().props.value).toBe('Food spending'));
  await write('   ');
  await press('Save name');
  expect(text()).toContain('Enter a name.');
  await write(' Groceries ');
  let save = (_chat: unknown) => {};
  api.ai.updateChatSession.mockReturnValue(
    new Promise((resolve) => (save = resolve)),
  );
  await press('Save name');
  await until(() => expect(input().props.disabled).toBe(true));
  await act(async () => save(chat));
  expect(api.ai.updateChatSession).toHaveBeenCalledWith({
    id: 'chat',
    request: { title: 'Groceries' },
  });
  expect(mocks.preventRemove).toHaveBeenCalledWith(true, expect.anything());
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(mocks.preventRemove.mock.lastCall![0]).toBe(false);
});

it('deletes a chat after asking', async () => {
  api.ai.deleteChatSession.mockResolvedValue(chat);
  show(<ChatDetailsScreen chatId="chat" />);
  await untilText('Delete chat');
  act(() =>
    renderer.root.findAllByType(host('luna-button'))[1].props.onClick(),
  );
  expect(api.ai.deleteChatSession).not.toHaveBeenCalled();
  const { actions } = mocks.alert.mock.calls[0][0] as { actions: Action[] };
  api.ai.getChatSessions.mockResolvedValue([]);
  await act(async () =>
    actions.find(({ text: label }) => label === 'Delete')!.onPress!(),
  );
  await until(() => expect(mocks.dismissTo).toHaveBeenCalledWith('/assistant'));
  expect(api.ai.deleteChatSession).toHaveBeenCalledWith('chat');
  expect(text()).not.toContain('Chat not found');
});
