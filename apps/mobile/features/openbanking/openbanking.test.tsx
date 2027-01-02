import { ApiError, type GualletClient } from '@guallet/api-client';
import { GualletClientProvider, onlineManager } from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactElement, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Action = { text: string; onPress?: () => void };
type ListProps = {
  data: { id: string }[];
  renderItem: (row: { item: { id: string } }) => ReactNode;
  ListEmptyComponent: ReactNode;
};

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  dismissAuthSession: vi.fn(),
  openAuthSession: vi.fn(),
  router: {
    back: vi.fn(),
    dismissTo: vi.fn(),
    navigate: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
  },
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('react-native', async () => {
  const { createElement, Fragment } = await import('react');
  return {
    ActivityIndicator: 'activity-indicator',
    FlatList: ({ data, renderItem, ListEmptyComponent }: ListProps) =>
      data.length === 0
        ? ListEmptyComponent
        : data.map((item) =>
            createElement(Fragment, { key: item.id }, renderItem({ item })),
          ),
    Keyboard: { dismiss: vi.fn() },
    Platform: { OS: 'ios' },
    Pressable: 'pressable',
    RefreshControl: 'refresh-control',
    ScrollView: 'scroll-view',
    StyleSheet: { create: (styles: unknown) => styles },
    Text: 'text',
    View: 'view',
  };
});
vi.mock('expo-image', () => ({ Image: 'image' }));
vi.mock('expo-localization', () => ({
  useLocales: () => [{ regionCode: 'GB' }],
}));
vi.mock('expo-router', () => ({ useRouter: () => mocks.router }));
vi.mock('expo-web-browser', () => ({
  dismissAuthSession: mocks.dismissAuthSession,
  openAuthSessionAsync: mocks.openAuthSession,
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
  BuildingBankIcon: 'icon',
  CheckIcon: 'icon',
  ChevronRightIcon: 'icon',
}));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/features/institutions/components/CountrySheet', () => ({
  CountrySheet: 'country-sheet',
}));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ dateFormat: 'DD/MM/YYYY' }),
}));

import { BankAccountsScreen } from './screens/BankAccountsScreen';
import { BankAuthorizationScreen } from './screens/BankAuthorizationScreen';
import { BankCallbackScreen } from './screens/BankCallbackScreen';
import { BankConnectionScreen } from './screens/BankConnectionScreen';
import { BankConnectionsScreen } from './screens/BankConnectionsScreen';
import { BankCredentialsScreen } from './screens/BankCredentialsScreen';

const provider = {
  id: 'nordigen',
  name: 'Nordigen',
  credentialFields: [
    { name: 'secretId', secret: false },
    { name: 'secretKey', secret: true },
  ],
  supportsBankAuthorization: true,
  supportedCountries: ['ES', 'GB'],
};
const connection = {
  id: 'connection',
  providerId: 'nordigen',
  status: 'configured',
  credentialHint: '1234',
  accountsRefreshedAt: null,
  lastSyncedAt: null,
};
const current = {
  id: 'current',
  name: 'Current',
  institutionName: 'Bank',
  currency: 'GBP',
  linkedAccountId: null as string | null,
};
const savings = { ...current, id: 'savings', name: 'Savings' };

const api = {
  authorize: vi.fn(),
  completeAuthorization: vi.fn(),
  createConnection: vi.fn(),
  deleteConnection: vi.fn(),
  getAccounts: vi.fn(),
  getConnections: vi.fn(),
  getInstitutions: vi.fn(),
  getJob: vi.fn(),
  getProviders: vi.fn(),
  importAccounts: vi.fn(),
  replaceCredentials: vi.fn(),
  syncAccounts: vi.fn(),
  refreshAccounts: vi.fn(),
  unlinkAccount: vi.fn(),
};

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
let queryClient: QueryClient;

const show = (screen: ReactElement) =>
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider
          client={{ openbanking: api } as unknown as GualletClient}
        >
          {screen}
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
    assertion();
  });
const text = () =>
  renderer.root
    .findAllByType(host('text'))
    .map(({ props }) => [props.children].flat().join(''))
    .join('\n');
const button = (label: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(
      ({ props }) =>
        props.children === label ||
        props.accessibilityLabel === label ||
        props.children?.props?.children === label,
    );
const press = (label: string) =>
  act(async () => button(label)!.props.onClick());
const row = (label: string) =>
  renderer.root
    .findAllByType(host('pressable'))
    .find(({ props }) => props.accessibilityLabel === label)!;
const pressRow = (label: string) => act(async () => row(label).props.onPress());
const input = (label: string) =>
  renderer.root
    .findAllByType(host('text-input'))
    .find(({ props }) => props.label === label)!;
const type = (label: string, value: string) =>
  act(async () => input(label).props.onChangeText(value));
/** Chooses an action of the last alert. */
const chooseAction = (label: string) =>
  act(async () => {
    const [{ actions }] = mocks.alert.mock.lastCall as [{ actions: Action[] }];
    actions.find((action) => action.text === label)!.onPress!();
  });

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  onlineManager.setOnline(true);
  for (const mock of Object.values(api)) mock.mockReset();
  api.getProviders.mockResolvedValue([provider]);
  api.getConnections.mockResolvedValue([connection]);
  api.getAccounts.mockResolvedValue({
    accounts: [current, savings],
    refreshedAt: null,
  });
  api.getInstitutions.mockResolvedValue([
    { id: 'bank', name: 'Bank', logo: null },
  ]);
  api.getJob.mockResolvedValue({ status: 'completed', operation: 'refresh' });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

it('lists the providers with the state of their connection', async () => {
  api.getProviders.mockResolvedValue([
    provider,
    { ...provider, id: 'synci', name: 'Synci' },
  ]);
  show(<BankConnectionsScreen />);
  await until(() => expect(row('Synci, Not set up')).toBeDefined());
  await pressRow('Nordigen, Not synced yet');
  expect(mocks.router.push).toHaveBeenCalledWith('/bank-connections/nordigen');
});

it('says that the connections did not load without the internet', async () => {
  onlineManager.setOnline(false);
  show(<BankConnectionScreen providerId="nordigen" />);
  await until(() =>
    expect(text()).toContain('Couldn’t load your bank connections'),
  );
});

it('sets up a provider, and keeps the credentials after a failure', async () => {
  api.getConnections.mockResolvedValue([]);
  api.createConnection.mockRejectedValueOnce(new Error('refused'));
  api.createConnection.mockResolvedValue(connection);
  show(<BankCredentialsScreen providerId="nordigen" />);
  await until(() => expect(input('Secret key')).toBeDefined());
  expect(input('Secret key').props.secureTextEntry).toBe(true);
  await press('Check and save');
  expect(input('Secret ID').props.error).toBe('Enter a valid credential.');
  expect(api.createConnection).not.toHaveBeenCalled();

  await type('Secret ID', ' id ');
  await type('Secret key', 'key');
  await press('Check and save');
  await until(() => expect(text()).toContain('Couldn’t save the credentials.'));
  expect(input('Secret key').props.value).toBe('key');

  await press('Check and save');
  await until(() =>
    expect(mocks.router.replace).toHaveBeenCalledWith(
      '/bank-connections/nordigen/authorize',
    ),
  );
  expect(api.createConnection).toHaveBeenLastCalledWith({
    providerId: 'nordigen',
    credentials: { secretId: 'id', secretKey: 'key' },
  });
});

it('replaces the credentials of a provider that turns out to be set up', async () => {
  api.getConnections.mockResolvedValue([]);
  show(<BankCredentialsScreen providerId="nordigen" />);
  await until(() => expect(input('Secret ID')).toBeDefined());
  await type('Secret ID', 'id');
  await type('Secret key', 'key');

  let refuse!: (error: Error) => void;
  api.createConnection.mockReturnValueOnce(
    new Promise((_, reject) => {
      refuse = reject;
    }),
  );
  await press('Check and save');
  await until(() => expect(input('Secret key').props.disabled).toBe(true));
  api.getConnections.mockResolvedValue([connection]);
  await act(async () => refuse(new ApiError('', 409)));
  await until(() => expect(text()).toContain('already set up'));
  expect(input('Secret key').props.disabled).toBe(false);

  await press('Check and save');
  await until(() => expect(mocks.router.replace).toHaveBeenCalled());
  expect(api.replaceCredentials).toHaveBeenCalledWith('connection', {
    credentials: { secretId: 'id', secretKey: 'key' },
  });
});

it('opens the page of the bank and returns with its answer', async () => {
  api.authorize.mockResolvedValue({ redirectUrl: 'https://bank.example/ok' });
  show(<BankAuthorizationScreen providerId="nordigen" />);
  await until(() => expect(row('Connect Bank')).toBeDefined());
  // The region of the phone is one of the countries of the provider.
  expect(api.getInstitutions).toHaveBeenCalledWith('connection', 'GB');

  mocks.openAuthSession.mockResolvedValue({ type: 'cancel' });
  await pressRow('Connect Bank');
  await until(() => expect(text()).toContain('You left the page of the bank.'));
  expect(api.authorize).toHaveBeenCalledWith('connection', {
    institutionId: 'bank',
    redirectUrl: 'guallet://bank-connections/callback',
  });
  expect(mocks.router.navigate).not.toHaveBeenCalled();

  mocks.openAuthSession.mockResolvedValue({
    type: 'success',
    url: 'guallet://bank-connections/callback?connectionId=1&authorizationId=2',
  });
  await pressRow('Connect Bank');
  await until(() =>
    expect(mocks.router.navigate).toHaveBeenCalledWith(
      '/bank-connections/callback?connectionId=1&authorizationId=2',
    ),
  );
});

it('opens only secure pages', async () => {
  api.authorize.mockResolvedValue({ redirectUrl: 'http://bank.example' });
  show(<BankAuthorizationScreen providerId="nordigen" />);
  await until(() => expect(row('Connect Bank')).toBeDefined());
  await pressRow('Connect Bank');
  await until(() =>
    expect(text()).toContain('Couldn’t open the page of the bank.'),
  );
  expect(mocks.openAuthSession).not.toHaveBeenCalled();
});

it.each([
  [{ result: 'cancelled' }, 'You cancelled the access'],
  [{ result: 'failed' }, 'The bank reported a problem.'],
  [{ connectionId: undefined }, 'This link isn’t valid'],
])('shows why a bank was not connected: %o', async (params, message) => {
  show(
    <BankCallbackScreen
      connectionId="connection"
      authorizationId="authorization"
      {...params}
    />,
  );
  await until(() => expect(text()).toContain(message));
  expect(api.completeAuthorization).not.toHaveBeenCalled();
});

it('can leave a completed callback when the connection has been removed', async () => {
  api.getConnections.mockResolvedValue([]);
  api.completeAuthorization.mockResolvedValue({ jobId: 'job' });
  show(
    <BankCallbackScreen
      connectionId="connection"
      authorizationId="authorization"
    />,
  );
  await until(() =>
    expect(text()).toContain('Bank connection no longer available'),
  );
  await press('See bank connections');
  expect(mocks.router.dismissTo).toHaveBeenCalledWith('/bank-connections');
});

it('waits for the provider before offering account selection', async () => {
  let resolveConnections!: (items: (typeof connection)[]) => void;
  api.getConnections.mockReturnValueOnce(
    new Promise((resolve) => {
      resolveConnections = resolve;
    }),
  );
  api.completeAuthorization.mockResolvedValue({ jobId: 'job' });
  show(
    <BankCallbackScreen
      connectionId="connection"
      authorizationId="authorization"
    />,
  );
  await until(() => expect(text()).toContain('Loading bank connection…'));
  expect(text()).not.toContain('Choose accounts');
  resolveConnections([connection]);
  await until(() => expect(text()).toContain('Bank connected'));
  await press('Choose accounts');
  expect(mocks.router.push).toHaveBeenCalledWith(
    '/bank-connections/nordigen/accounts',
  );
});

it('confirms the access and finds the accounts', async () => {
  api.completeAuthorization.mockRejectedValueOnce(new Error('pending'));
  api.completeAuthorization.mockResolvedValue({ jobId: 'job' });
  api.getJob.mockResolvedValueOnce({
    status: 'failed',
    operation: 'refresh',
    error: 'The provider is down.',
  });
  show(
    <BankCallbackScreen
      connectionId="connection"
      authorizationId="authorization"
    />,
  );
  await until(() =>
    expect(text()).toContain('The bank hasn’t confirmed the access.'),
  );
  await press('Try again');
  await until(() => expect(text()).toContain('The provider is down.'));

  api.completeAuthorization.mockResolvedValue({ jobId: 'second' });
  await press('Try again');
  await until(() => expect(text()).toContain('Bank connected'));
  await press('Choose accounts');
  expect(mocks.router.push).toHaveBeenCalledWith(
    '/bank-connections/nordigen/accounts',
  );
  expect(api.completeAuthorization).toHaveBeenCalledTimes(3);
});

it('adds the chosen accounts', async () => {
  api.importAccounts.mockResolvedValue({ jobId: 'job' });
  api.getAccounts.mockResolvedValue({
    accounts: [
      { ...current, linkedAccountId: 'local' },
      savings,
      { ...current, id: 'old', name: 'Old', status: 'unavailable' },
    ],
    refreshedAt: null,
  });
  show(<BankAccountsScreen providerId="nordigen" />);
  await until(() => expect(row('Savings, Bank · GBP')).toBeDefined());
  expect(row('Current, Bank · GBP').props.disabled).toBe(true);
  expect(row('Old, Bank · GBP').props.disabled).toBe(true);
  expect(button('Choose accounts to add')!.props.disabled).toBe(true);

  await pressRow('Savings, Bank · GBP');
  api.getJob.mockResolvedValue({ status: 'completed', operation: 'import' });
  api.getAccounts.mockResolvedValue({
    accounts: [{ ...savings, linkedAccountId: 'new' }],
    refreshedAt: null,
  });
  await press('Add 1 account');
  await until(() => expect(button('View accounts')).toBeDefined());
  expect(api.importAccounts).toHaveBeenCalledWith('connection', {
    accountIds: ['savings'],
  });
});

it('syncs, and shows what went wrong', async () => {
  show(<BankConnectionScreen providerId="nordigen" />);
  await until(() => expect(button('Sync now')).toBeDefined());

  onlineManager.setOnline(false);
  await press('Sync now');
  await until(() => expect(text()).toContain('You’re offline.'));
  onlineManager.setOnline(true);

  api.syncAccounts.mockResolvedValue({ jobId: 'running' });
  api.getJob.mockResolvedValueOnce({ status: 'running', operation: 'sync' });
  await press('Sync now');
  await until(() => expect(text()).toContain('This can take a few minutes'));
  expect(button('Sync now')!.props.disabled).toBe(true);
  expect(button('Disconnect provider')!.props.disabled).toBe(true);

  api.getJob.mockResolvedValue({
    status: 'completed',
    operation: 'sync',
    result: { errors: ['remote-id'] },
  });
  await act(() => queryClient.refetchQueries());
  await until(() =>
    expect(text()).toContain('Some accounts couldn’t be synced.'),
  );
  expect(text()).not.toContain('remote-id');
  expect(button('Sync now')!.props.disabled).toBe(false);
});

it('finds the accounts again after replacing the credentials', async () => {
  api.getAccounts.mockResolvedValue({ accounts: [], refreshedAt: null });
  api.refreshAccounts.mockResolvedValue({ jobId: 'job' });
  show(<BankConnectionScreen providerId="nordigen" />);
  await until(() => expect(button('Find accounts')).toBeDefined());
  expect(text()).not.toContain('No accounts yet.');

  api.getAccounts.mockResolvedValue({
    accounts: [{ ...current, linkedAccountId: 'local' }],
    refreshedAt: '2026-12-31T00:00:00.000Z',
  });
  await press('Find accounts');
  await until(() => expect(button('Unlink Current')).toBeDefined());
  expect(button('Find accounts')).toBeUndefined();
});

it('unlinks an account and disconnects only after a confirmation', async () => {
  api.getAccounts.mockResolvedValue({
    accounts: [{ ...current, linkedAccountId: 'local' }],
    refreshedAt: null,
  });
  show(<BankConnectionScreen providerId="nordigen" />);
  await until(() => expect(button('Unlink Current')).toBeDefined());
  await press('Unlink Current');
  expect(api.unlinkAccount).not.toHaveBeenCalled();
  await chooseAction('Unlink');
  await until(() =>
    expect(api.unlinkAccount).toHaveBeenCalledWith('connection', 'current'),
  );

  api.deleteConnection.mockRejectedValueOnce(new Error('down'));
  await press('Disconnect provider');
  expect(api.deleteConnection).not.toHaveBeenCalled();
  await chooseAction('Disconnect');
  await until(() =>
    expect(mocks.toast.error).toHaveBeenCalledWith(
      'Couldn’t disconnect. Please try again.',
    ),
  );
  expect(mocks.router.dismissTo).not.toHaveBeenCalled();

  await press('Disconnect provider');
  await chooseAction('Disconnect');
  await until(() =>
    expect(mocks.router.dismissTo).toHaveBeenCalledWith('/bank-connections'),
  );
});
