import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createAccount: vi.fn(),
  loginWithProvider: vi.fn(),
  getSession: vi.fn(),
  replace: vi.fn(),
  config: { WEBAPP_URL: '' },
}));

vi.mock('react-native', () => ({
  Pressable: 'pressable',
  StyleSheet: { create: (styles: unknown) => styles },
  View: 'view',
}));
vi.mock('expo-router', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/BuildConfig', () => ({ BuildConfig: mocks.config }));
vi.mock('@/auth/auth', () => ({
  authClient: { getSession: mocks.getSession },
}));
vi.mock('@/auth/useAuth', () => ({
  useAuth: () => ({
    createAccount: mocks.createAccount,
    loginWithProvider: mocks.loginWithProvider,
  }),
}));
vi.mock('@/components/external-link', () => ({
  ExternalLink: 'external-link',
}));
vi.mock('@/features/login/components/AuthLayout', () => ({
  AuthIntro: 'auth-intro',
  AuthLink: 'auth-link',
  AuthNotice: 'auth-notice',
  AuthScreen: 'auth-screen',
}));
vi.mock('@/features/login/components/GoogleButton', () => ({
  GoogleButton: 'google-button',
}));
vi.mock('@guallet/luna-mobile/icons', () => ({ CheckIcon: 'check-icon' }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    Button: 'luna-button',
    Divider: 'divider',
    Label: 'label',
    Stack: 'stack',
    TextInput: 'text-input',
  };
});

import { RegisterScreen } from './RegisterScreen';

/** Mocked host components are string tags that React Native types do not list. */
const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;

const input = (label: string) => renderer.root.findByProps({ label });
const checkbox = () =>
  renderer.root.findByProps({ accessibilityRole: 'checkbox' });
const type = (label: string, text: string) =>
  act(async () => input(label).props.onChangeText(text));
const button = (text: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(({ props }) => props.children === text);
const submit = () => act(async () => button('Create account')?.props.onClick());
const notice = () =>
  renderer.root.findAllByType(host('auth-notice'))[0]?.props.children;

async function fill() {
  await type('Full name', ' Ana ');
  await type('Email address', ' ana@example.com ');
  await type('Password', 'correct horse');
  await type('Confirm password', 'correct horse');
  await act(async () => checkbox().props.onPress());
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.config.WEBAPP_URL = '';
  await act(async () => {
    renderer = create(<RegisterScreen />);
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  vi.resetAllMocks();
});

it('says what is missing and sends nothing', async () => {
  await type('Password', 'short');
  await type('Confirm password', 'other');
  await submit();

  expect(input('Full name').props.error).toBe('Enter at least 2 characters.');
  expect(input('Email address').props.error).toBe(
    'Enter a valid email address.',
  );
  expect(input('Password').props.error).toBe('Use at least 8 characters.');
  expect(input('Confirm password').props.error).toBe('Passwords do not match.');
  expect(checkbox().props.accessibilityHint).toBe(
    'Accept the terms to continue.',
  );
  expect(mocks.createAccount).not.toHaveBeenCalled();
});

it('needs the terms to be accepted', async () => {
  await fill();
  await act(async () => checkbox().props.onPress());
  await submit();
  expect(mocks.createAccount).not.toHaveBeenCalled();

  mocks.createAccount.mockResolvedValue({ success: true, error: null });
  await act(async () => checkbox().props.onPress());
  await submit();
  expect(mocks.createAccount).toHaveBeenCalledOnce();
});

it('creates the account once, however often the button is pressed', async () => {
  let finish!: (result: object) => void;
  mocks.createAccount.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await fill();
  const press = button('Create account')?.props.onClick;
  await act(async () => {
    press();
    press();
  });
  expect(button('Creating account…')?.props.disabled).toBe(true);
  await act(async () => finish({ success: true, error: null }));

  expect(mocks.createAccount.mock.calls).toEqual([
    [{ name: 'Ana', email: 'ana@example.com', password: 'correct horse' }],
  ]);
  // AuthNavigator leaves this screen; the button is for when it can't.
  await act(async () => button('Continue to sign in')?.props.onClick());
  expect(mocks.replace).toHaveBeenCalledWith({
    pathname: '/login/password',
    params: { email: 'ana@example.com' },
  });
});

it('offers to sign in when the account exists, until the form changes', async () => {
  mocks.createAccount.mockResolvedValue({
    success: false,
    error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', message: '' },
  });
  await fill();
  await submit();

  expect(notice()).toContain('already have an account');
  await act(async () => button('Sign in with this email')?.props.onClick());
  expect(mocks.replace).toHaveBeenCalledWith({
    pathname: '/login/password',
    params: { email: 'ana@example.com' },
  });

  await type('Email address', 'other@example.com');
  expect(notice()).toBeUndefined();
  expect(button('Sign in with this email')).toBeUndefined();
});

it.each([
  ['TOO_MANY_REQUESTS', 'Too many attempts'],
  ['unexpected_error', 'Check your connection'],
])(
  'explains %s, keeps the form and lets the user retry',
  async (code, text) => {
    mocks.createAccount.mockResolvedValue({
      success: false,
      error: { code, message: 'internal details' },
    });
    await fill();
    await submit();

    expect(notice()).toContain(text);
    expect(input('Password').props.value).toBe('correct horse');
    await submit();
    expect(mocks.createAccount).toHaveBeenCalledTimes(2);
  },
);

it('opens Google only once for two simultaneous presses and allows retry', async () => {
  const press = renderer.root.findByType(host('google-button')).props.onPress;
  mocks.loginWithProvider.mockRejectedValue(new Error('offline'));
  await act(async () => {
    await Promise.all([press(), press()]);
  });
  expect(mocks.loginWithProvider).toHaveBeenCalledOnce();
  expect(notice()).toContain('Google did not finish the sign-in.');
  await act(async () => {
    await press();
  });
  expect(mocks.loginWithProvider).toHaveBeenCalledTimes(2);
});

it('signs up with Google and shows why it failed', async () => {
  const google = () =>
    renderer.root.findByType(host('google-button')).props.onPress();
  mocks.loginWithProvider.mockResolvedValue({ success: true, error: null });
  mocks.getSession.mockResolvedValue({ data: { user: { id: 'user' } } });
  await act(google);
  expect(mocks.loginWithProvider).toHaveBeenCalledWith(
    'google',
    'guallet://login/callback',
    'guallet://login/callback',
  );
  expect(notice()).toBeUndefined();

  // The browser closed without a session. Google can't be used for an account
  // with a password until its email address is verified.
  mocks.getSession.mockResolvedValue({ data: null });
  await act(google);
  expect(notice()).toContain('Google did not finish the sign-in.');
  expect(notice()).toContain('sign in with your password');

  // The session could not be read, so it may exist.
  for (const failure of [
    () => mocks.getSession.mockRejectedValue(new Error('Network')),
    () => mocks.getSession.mockResolvedValue({ data: null, error: {} }),
  ]) {
    failure();
    await act(google);
    expect(notice()).toContain('We could not check your sign-in.');
    expect(renderer.root.findByType(host('auth-screen')).props.isLoading).toBe(
      false,
    );
  }

  mocks.loginWithProvider.mockResolvedValue({
    success: false,
    error: { code: 'oauth_error', message: 'Google is unavailable' },
  });
  await act(google);
  expect(notice()).toBe('Google is unavailable');

  // It is about the last try only.
  mocks.loginWithProvider.mockReturnValue(new Promise(() => {}));
  await act(async () => void google());
  expect(notice()).toBeUndefined();
});

it('links to the terms only when the address of the webapp is set', async () => {
  const links = () =>
    renderer.root
      .findAllByType(host('external-link'))
      .map(({ props }) => props.href);
  expect(links()).toEqual([]);

  mocks.config.WEBAPP_URL = 'https://guallet.example/';
  await type('Full name', 'Ana');
  await act(async () => checkbox().props.onPress());
  expect(links()).toEqual([
    'https://guallet.example/terms',
    'https://guallet.example/privacy',
  ]);
});

it('moves to the next field from the keyboard', async () => {
  const focused: string[] = [];
  act(() => renderer.unmount());
  await act(async () => {
    renderer = create(<RegisterScreen />, {
      createNodeMock: ({ props }) => ({
        focus: () => focused.push((props as { label: string }).label),
      }),
    });
  });
  for (const label of ['Full name', 'Email address', 'Password']) {
    expect(input(label).props.submitBehavior).toBe('submit');
    act(() => input(label).props.onSubmitEditing());
  }
  expect(focused).toEqual(['Email address', 'Password', 'Confirm password']);
  expect(mocks.createAccount).not.toHaveBeenCalled();
});
