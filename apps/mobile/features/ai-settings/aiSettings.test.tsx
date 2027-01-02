import { ApiError, type GualletClient } from '@guallet/api-client';
import {
  AI_AGENTS_QUERY_KEY,
  AI_CHAT_SESSIONS_QUERY_KEY,
  AI_PROVIDER_CONNECTIONS_QUERY_KEY,
  GualletClientProvider,
  onlineManager,
} from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactElement, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type ListProps = {
  data: { id: string }[];
  renderItem: (row: { item: { id: string } }) => ReactNode;
  ListEmptyComponent?: ReactNode;
};
type Action = { text: string; onPress?: () => void };

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  back: vi.fn(),
  dismissTo: vi.fn(),
  preventRemove: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('react-native', async () => {
  const { Fragment, createElement } = await import('react');
  const FlatList = ({ data, renderItem, ListEmptyComponent }: ListProps) =>
    createElement(
      'list',
      {},
      ...data.map((item) =>
        createElement(Fragment, { key: item.id }, renderItem({ item })),
      ),
      data.length === 0 &&
        createElement(Fragment, { key: 'empty' }, ListEmptyComponent),
    );
  return {
    ActivityIndicator: 'activity-indicator',
    FlatList,
    Keyboard: { dismiss: vi.fn() },
    Pressable: 'pressable',
    RefreshControl: 'refresh-control',
    // Without the refresh control, which JSON can't show.
    ScrollView: ({ children }: { children: ReactNode }) => children,
    StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
    Text: 'text',
    View: 'view',
  };
});
vi.mock('expo-image', () => ({ Image: 'image' }));
vi.mock('expo-router', () => {
  const { back, dismissTo, push, replace } = mocks;
  const router = { back, dismissTo, push, replace };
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
    BottomSheet: 'bottom-sheet',
    Button: 'luna-button',
    KeyboardAwareScrollView: 'scroll-view',
    Stack: 'stack',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/luna-mobile/icons', () => ({
  BuildingBankIcon: 'icon',
  CheckIcon: 'icon',
  ChevronRightIcon: 'icon',
}));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/components/ui/SelectionSheet', () => ({
  SelectionSheet: 'selection-sheet',
}));
vi.mock('@/features/institutions/institutions', () => ({
  institutionInitials: vi.fn(),
}));

import { AiAgentScreen } from './screens/AiAgentScreen';
import { AiProviderScreen } from './screens/AiProviderScreen';
import { AiSettingsScreen } from './screens/AiSettingsScreen';
import { NewAiAgentScreen } from './screens/NewAiAgentScreen';
import { NewAiProviderScreen } from './screens/NewAiProviderScreen';

const openai = {
  id: 'openai-key',
  provider: 'openai',
  displayName: 'My key',
  hasToken: true,
  tokenHint: '...abcd',
};
const router = {
  id: 'router-key',
  provider: 'openrouter',
  displayName: 'Router',
  hasToken: true,
  tokenHint: null,
};
const coach = {
  id: 'coach',
  connectionId: 'openai-key',
  connectionDisplayName: 'My key',
  provider: 'openai',
  name: 'Coach',
  modelId: 'gpt-mini',
  modelName: 'GPT mini',
  customPrompt: 'Be brief',
};

const api = {
  ai: {
    createAgent: vi.fn(),
    createProviderConnection: vi.fn(),
    deleteAgent: vi.fn(),
    deleteProviderConnection: vi.fn(),
    getAgents: vi.fn(),
    getModels: vi.fn(),
    getProviderConnections: vi.fn(),
    updateAgent: vi.fn(),
    updateProviderConnection: vi.fn(),
  },
};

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
const byLabel = (type: string, label: string) =>
  renderer.root
    .findAllByType(host(type))
    .find(
      ({ props }) =>
        props.label === label ||
        props.accessibilityLabel === label ||
        props.children === label,
    )!;
const input = (label: string) => byLabel('text-input', label);
const type = (label: string, value: string) =>
  act(async () => input(label).props.onChangeText(value));
const press = (label: string) =>
  act(async () => byLabel('luna-button', label).props.onClick());
const tap = (label: string) =>
  act(async () => byLabel('pressable', label).props.onPress());
const sheet = (name: string) =>
  renderer.root
    .findAllByType(host(name))
    .find(({ props }) => props.title === 'Choose a provider')!;
/** Presses the delete button of a form, and then the one of the alert. */
const confirmDeletion = async () => {
  const buttons = renderer.root.findAllByType(host('luna-button'));
  await act(async () => buttons.at(-1)!.props.onClick());
  const { actions } = mocks.alert.mock.calls[0][0] as { actions: Action[] };
  await act(async () =>
    actions.find(({ text: label }) => label === 'Delete')!.onPress!(),
  );
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  api.ai.getProviderConnections.mockResolvedValue([openai, router]);
  api.ai.getAgents.mockResolvedValue([coach]);
  api.ai.getModels.mockResolvedValue([
    { id: 'gpt-mini', name: 'GPT mini' },
    { id: 'gpt-large', name: 'GPT large' },
  ]);
});
afterEach(() => {
  act(() => renderer.unmount());
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('lists the providers and the agents', async () => {
  show(<AiSettingsScreen />);
  await untilText('GPT mini · My key');
  await tap('My key, OpenAI · ...abcd');
  expect(mocks.push).toHaveBeenCalledWith('/ai-settings/providers/openai-key');
  await tap('Coach, GPT mini · My key');
  expect(mocks.push).toHaveBeenCalledWith('/ai-settings/agents/coach');
});

it('tells what did not load from what is empty', async () => {
  api.ai.getAgents.mockRejectedValue(new Error('down'));
  api.ai.getProviderConnections.mockResolvedValue([]);
  show(<AiSettingsScreen />);
  await untilText('Couldn’t load the agents');
  await untilText('Add an AI provider with your own API token.');
  expect(byLabel('luna-button', 'Add agent')).toBeUndefined();
});

it('adds a provider with a hidden token', async () => {
  api.ai.createProviderConnection.mockResolvedValue(router);
  show(<NewAiProviderScreen />);
  await press('Save provider');
  expect(text()).toContain('Enter a name.');
  expect(text()).toContain('Enter an API token.');

  expect(input('API token').props).toMatchObject({
    autoComplete: 'off',
    autoCorrect: false,
    secureTextEntry: true,
  });
  await act(async () => sheet('selection-sheet').props.onSelect('openrouter'));
  await type('Name', ' Router ');
  await type('API token', ' secret-token ');
  await press('Save provider');
  expect(api.ai.createProviderConnection).toHaveBeenCalledWith({
    provider: 'openrouter',
    displayName: 'Router',
    apiToken: 'secret-token',
  });
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  // The token is gone from the memory of the app.
  await until(() =>
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0),
  );
});

it('holds the screen while it saves, and asks before losing changes', async () => {
  let save!: (value: object) => void;
  api.ai.updateAgent.mockReturnValue(
    new Promise((resolve) => {
      save = resolve;
    }),
  );
  const leave = () =>
    act(async () => {
      const [isHeld, onLeave] = mocks.preventRemove.mock.lastCall as [
        boolean,
        (event: { data: { action: string } }) => void,
      ];
      if (isHeld) onLeave({ data: { action: 'GO_BACK' } });
    });
  show(<AiAgentScreen agentId="coach" />);
  await until(() => expect(input('Name').props.value).toBe('Coach'));
  await leave();
  expect(mocks.alert).not.toHaveBeenCalled();

  await type('Name', 'Analyst');
  await leave();
  expect(mocks.alert).toHaveBeenCalledOnce();

  await press('Save agent');
  expect(mocks.preventRemove.mock.lastCall![0]).toBe(true);
  await leave();
  expect(mocks.alert).toHaveBeenCalledOnce();

  await act(async () => save(coach));
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(mocks.preventRemove.mock.lastCall![0]).toBe(false);
});

it('says why a token was not accepted, and keeps the form', async () => {
  show(<NewAiProviderScreen />);
  await type('Name', 'Router');
  await type('API token', 'wrong');
  for (const [status, message] of [
    [400, 'The provider rejected this API token.'],
    [429, 'Too many attempts.'],
    [502, 'Couldn’t check the API token with the provider.'],
    [500, 'Couldn’t save the provider.'],
  ] as const) {
    api.ai.createProviderConnection.mockRejectedValueOnce(
      new ApiError('', status),
    );
    await press('Save provider');
    await untilText(message);
  }
  expect(input('API token').props.value).toBe('wrong');
  expect(mocks.back).not.toHaveBeenCalled();

  act(() => onlineManager.setOnline(false));
  await press('Save provider');
  await untilText('You’re offline.');
});

it('renames a provider without touching its token', async () => {
  api.ai.updateProviderConnection.mockResolvedValue(openai);
  show(<AiProviderScreen connectionId="openai-key" />);
  await until(() => expect(input('Name').props.value).toBe('My key'));
  expect(input('New API token').props.value).toBe('');
  expect(input('New API token').props.description).toContain('...abcd');
  await type('Name', 'Work key');
  await press('Save provider');
  expect(api.ai.updateProviderConnection).toHaveBeenCalledWith({
    id: 'openai-key',
    request: { displayName: 'Work key', apiToken: undefined },
  });
});

it('deletes a provider after asking', async () => {
  api.ai.deleteProviderConnection.mockResolvedValue(openai);
  show(<AiProviderScreen connectionId="openai-key" />);
  await untilText('Delete provider');
  api.ai.getProviderConnections.mockResolvedValue([router]);
  await confirmDeletion();
  expect(api.ai.deleteProviderConnection).toHaveBeenCalledWith('openai-key');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(text()).not.toContain('doesn’t exist');
});

it('creates an agent with a model of its provider', async () => {
  api.ai.createAgent.mockResolvedValue(coach);
  show(<NewAiAgentScreen />);
  await untilText('Save agent');
  expect(api.ai.getModels).not.toHaveBeenCalled();
  await press('Save agent');
  expect(text()).toContain('Enter a name.');
  expect(text()).toContain('Choose a model.');

  await type('Name', 'Analyst');
  await act(async () => sheet('selection-sheet').props.onSelect('router-key'));
  await tap('Model: Choose a model');
  await untilText('GPT large');
  expect(api.ai.getModels).toHaveBeenCalledWith('router-key');
  await type('Search models', 'large');
  expect(byLabel('pressable', 'GPT mini, gpt-mini')).toBeUndefined();
  await tap('GPT large, gpt-large');
  await press('Save agent');
  expect(api.ai.createAgent).toHaveBeenCalledWith({
    connectionId: 'router-key',
    name: 'Analyst',
    modelId: 'gpt-large',
    modelName: 'GPT large',
    customPrompt: '',
  });
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
});

it('can load the models again', async () => {
  api.ai.getModels.mockRejectedValueOnce(new Error('down'));
  show(<NewAiAgentScreen />);
  await untilText('Save agent');
  await tap('Model: Choose a model');
  await untilText('Couldn’t load the models');
  await press('Try again');
  await untilText('GPT large');
});

it('sends the fields of a failed save again', async () => {
  // Both may have been stored: only the answers were lost.
  api.ai.updateProviderConnection.mockRejectedValue(new Error('No answer'));
  show(<AiProviderScreen connectionId="openai-key" />);
  await until(() => expect(input('Name').props.value).toBe('My key'));
  await type('Name', 'Work key');
  await press('Save provider');
  await type('Name', 'My key');
  await press('Save provider');
  expect(api.ai.updateProviderConnection).toHaveBeenLastCalledWith({
    id: 'openai-key',
    request: { displayName: 'My key', apiToken: undefined },
  });
  act(() => renderer.unmount());

  api.ai.updateAgent.mockRejectedValue(new Error('No answer'));
  show(<AiAgentScreen agentId="coach" />);
  await until(() => expect(input('Name').props.value).toBe('Coach'));
  await type('Name', 'Trainer');
  await press('Save agent');
  await type('Name', 'Coach');
  await press('Save agent');
  expect(api.ai.updateAgent).toHaveBeenLastCalledWith({
    id: 'coach',
    request: { name: 'Coach' },
  });
});

it('changes an agent, and forgets the model with another provider', async () => {
  api.ai.updateAgent.mockResolvedValue(coach);
  show(<AiAgentScreen agentId="coach" />);
  await until(() => expect(input('Name').props.value).toBe('Coach'));
  await type('Instructions (optional)', '  ');
  await press('Save agent');
  expect(api.ai.updateAgent).toHaveBeenCalledWith({
    id: 'coach',
    // What was left as it was isn't sent.
    request: { customPrompt: '' },
  });

  await act(async () => sheet('selection-sheet').props.onSelect('router-key'));
  await press('Save agent');
  expect(text()).toContain('Choose a model.');
  expect(api.ai.updateAgent).toHaveBeenCalledOnce();
});

it('invalidates cached chat summaries when the agent name changes', async () => {
  const key = [AI_CHAT_SESSIONS_QUERY_KEY];
  queryClient.setQueryData(key, [{ agentName: 'Coach' }]);
  api.ai.updateAgent.mockResolvedValue({ ...coach, name: 'Planner' });
  show(<AiAgentScreen agentId="coach" />);
  await until(() => expect(input('Name').props.value).toBe('Coach'));
  await type('Name', 'Planner');
  await press('Save agent');
  await until(() =>
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
  );
});

it('shows newer values until the user edits the form', async () => {
  queryClient.setQueryData([AI_AGENTS_QUERY_KEY], [coach]);
  let load!: (agents: object[]) => void;
  api.ai.getAgents.mockReturnValueOnce(
    new Promise((resolve) => {
      load = resolve;
    }),
  );
  api.ai.updateAgent.mockResolvedValue(coach);
  show(<AiAgentScreen agentId="coach" />);
  await until(() => expect(input('Name').props.value).toBe('Coach'));
  await act(async () => load([{ ...coach, name: 'Planner' }]));
  await until(() => expect(input('Name').props.value).toBe('Planner'));

  await type('Name', 'Analyst');
  api.ai.getAgents.mockResolvedValue([{ ...coach, name: 'Other' }]);
  await act(() => queryClient.invalidateQueries());
  expect(input('Name').props.value).toBe('Analyst');
  await press('Save agent');
  expect(api.ai.updateAgent).toHaveBeenCalledWith({
    id: 'coach',
    request: { name: 'Analyst', customPrompt: undefined },
  });
});

it('has a new or changed provider in the list before it loads again', async () => {
  const key = [AI_PROVIDER_CONNECTIONS_QUERY_KEY];
  queryClient.setQueryData(key, [openai]);
  api.ai.getProviderConnections.mockReturnValue(new Promise(() => {}));
  api.ai.createProviderConnection.mockResolvedValue(router);
  show(<NewAiProviderScreen />);
  await type('Name', 'Router');
  await type('API token', 'secret');
  await press('Save provider');
  await until(() =>
    expect(queryClient.getQueryData(key)).toEqual([openai, router]),
  );

  const renamed = { ...openai, displayName: 'Work key' };
  api.ai.updateProviderConnection.mockResolvedValue(renamed);
  act(() => renderer.unmount());
  show(<AiProviderScreen connectionId="openai-key" />);
  await type('Name', 'Work key');
  await press('Save provider');
  await until(() =>
    expect(queryClient.getQueryData(key)).toEqual([renamed, router]),
  );
});

it('deletes an agent after asking', async () => {
  api.ai.deleteAgent.mockResolvedValue(coach);
  show(<AiAgentScreen agentId="coach" />);
  await untilText('Delete agent');
  await confirmDeletion();
  expect(api.ai.deleteAgent).toHaveBeenCalledWith('coach');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
});

it('needs a provider before an agent', async () => {
  api.ai.getProviderConnections.mockResolvedValue([]);
  show(<NewAiAgentScreen />);
  await untilText('Add a provider first');
  await press('Add provider');
  expect(mocks.replace).toHaveBeenCalledWith('/ai-settings/providers/new');
});
