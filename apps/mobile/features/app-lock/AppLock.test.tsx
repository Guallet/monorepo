import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: false, isLoading: true, logout: vi.fn() },
  secure: new Map<string, string>(),
  isSecureStoreBroken: false,
  isCookieStuck: false,
  types: [] as number[],
  authenticate: vi.fn(),
  hasHardware: true,
  isEnrolled: true,
  appState: 'active',
  appStateListeners: new Set<(status: string) => void>(),
  clearAsyncStorage: vi.fn(),
  reload: vi.fn(),
  alert: vi.fn(),
  hideSplash: vi.fn(async () => {}),
}));

vi.mock('react-native', () => ({
  ActivityIndicator: 'activity-indicator',
  AppState: {
    get currentState() {
      return mocks.appState;
    },
    addEventListener: (_: string, listener: (status: string) => void) => {
      mocks.appStateListeners.add(listener);
      return { remove: () => mocks.appStateListeners.delete(listener) };
    },
  },
  ScrollView: 'scroll-view',
  StyleSheet: { create: (styles: unknown) => styles },
  Switch: 'switch',
  Text: 'text',
  View: 'view',
}));
vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'view' }));
vi.mock('expo', () => ({ reloadAppAsync: mocks.reload }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => {
    if (mocks.isSecureStoreBroken) throw new Error('unreadable');
    return mocks.secure.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    mocks.secure.set(key, value);
  },
  getItem: (key: string) => mocks.secure.get(key) ?? null,
  setItem: (key: string, value: string) => mocks.secure.set(key, value),
  deleteItemAsync: async (key: string) => {
    mocks.secure.delete(key);
  },
}));
vi.mock('@better-auth/expo/client', () => ({
  // Like the real one, it doesn't tell when a write fails.
  storageAdapter: (storage: {
    setItemAsync: (key: string, value: string) => Promise<void>;
  }) => ({
    setItemAsync: async (key: string, value: string) => {
      if (!mocks.isCookieStuck) await storage.setItemAsync(key, value);
    },
  }),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { clear: mocks.clearAsyncStorage },
}));
vi.mock('expo-local-authentication', () => ({
  authenticateAsync: mocks.authenticate,
  hasHardwareAsync: async () => mocks.hasHardware,
  isEnrolledAsync: async () => mocks.isEnrolled,
  supportedAuthenticationTypesAsync: async () => mocks.types,
}));
vi.mock('expo-router', () => {
  const router = { replace: () => {} };
  const navigation = { isReady: () => true, addListener: () => () => {} };
  return {
    useGlobalSearchParams: () => ({}),
    useNavigationContainerRef: () => navigation,
    usePathname: () => '/',
    useRouter: () => router,
    useSegments: () => ['(protected)'],
  };
});
vi.mock('expo-router/stack', () => {
  const Stack = ({ children }: { children: ReactNode }) => children;
  return {
    Stack: Object.assign(Stack, {
      Protected: ({
        children,
        guard,
      }: {
        children: ReactNode;
        guard: boolean;
      }) => guard && children,
      Screen: 'screen',
    }),
  };
});
vi.mock('expo-splash-screen', () => ({
  hideAsync: mocks.hideSplash,
  preventAutoHideAsync: async () => {},
}));
vi.mock('@guallet/auth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@guallet/luna-mobile/icons', () => ({ FingerprintIcon: 'icon' }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    useAlert: () => mocks.alert,
    Button: 'luna-button',
    ModalLoaderOverlay: 'loader',
    Stack: 'stack',
  };
});
vi.mock('@/hooks/navigation-screen-options', () => ({
  useNavigationScreenOptions: () => ({}),
}));
vi.mock('@/features/login/components/AuthLayout', () => ({
  // No AuthScreen: it needs a navigator, and there is none while locked.
  AuthIntro: 'auth-intro',
}));
vi.mock('@/auth/use-auth-destination', () => ({
  useAuthDestination: () => ({
    isInitialLinkReady: true,
    pendingDestination: null,
    clearPending: () => {},
  }),
}));

import { AuthNavigator } from '@/auth/auth-navigator';
import { BiometricLockRow } from '@/features/settings/components/BiometricLockRow';
import { sessionStorage } from '@/auth/sessionStorage';
import { AppLockProvider, useAppLock } from './AppLockProvider';

const lockKey = 'guallet.app-lock';
/** Mocked host components are string tags that React Native types do not list. */
const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer | undefined;

const setAppState = (status: string) =>
  act(async () => {
    mocks.appState = status;
    for (const listener of mocks.appStateListeners) listener(status);
  });
const SignOutButton = host('sign-out');
function SignOut() {
  const { signOut } = useAppLock();
  return <SignOutButton onPress={signOut} />;
}
const signOut = () =>
  act(async () => root().findByType(host('sign-out')).props.onPress());

const render = (auth: object = {}) =>
  act(async () => {
    mocks.auth = { ...mocks.auth, isLoading: false, ...auth };
    const app = (
      <AppLockProvider>
        <AuthNavigator />
        <BiometricLockRow />
        <SignOut />
      </AppLockProvider>
    );
    if (renderer) renderer.update(app);
    else renderer = create(app);
  });
const root = () => {
  if (!renderer) throw new Error('Nothing is rendered');
  return renderer.root;
};
const screens = () =>
  root()
    .findAllByType(host('screen'))
    .map(({ props }) => props.name);
const press = (text: string) =>
  act(async () =>
    root()
      .findAllByType(host('luna-button'))
      .find(({ props }) => props.children === text)
      ?.props.onClick(),
  );
const recovery = () => root().findAllByType(host('auth-intro'))[0]?.props;
const lockSwitch = () => root().findByType(host('switch')).props;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.secure.clear();
  mocks.secure.set(lockKey, 'on');
  mocks.appState = 'active';
  mocks.isSecureStoreBroken = false;
  mocks.isCookieStuck = false;
  mocks.types = [];
  mocks.hasHardware = true;
  mocks.isEnrolled = true;
  mocks.auth = {
    isAuthenticated: false,
    isLoading: true,
    logout: vi.fn(async () => ({ success: true })),
  };
  mocks.authenticate.mockResolvedValue({ success: true });
});
afterEach(() => {
  act(() => renderer?.unmount());
  renderer = undefined;
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('opens without a check when it is off', async () => {
  mocks.secure.clear();
  await render({ isAuthenticated: true });
  expect(screens()).toContain('(protected)');
  expect(mocks.authenticate).not.toHaveBeenCalled();
});

it('shows nothing of the account, under the splash, until verified', async () => {
  let finish!: (result: object) => void;
  mocks.authenticate.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await render({ isAuthenticated: true });
  expect(screens()).toEqual([]);
  expect(mocks.hideSplash).not.toHaveBeenCalled();

  await act(async () => finish({ success: true }));
  expect(screens()).toContain('(protected)');
  expect(mocks.hideSplash).toHaveBeenCalled();
  expect(mocks.authenticate).toHaveBeenCalledOnce();
});

it('checks a session that only appears once there is a connection', async () => {
  mocks.authenticate.mockResolvedValue({ success: false, error: 'lockout' });
  await render({ isAuthenticated: false });
  expect(screens()).toEqual(['welcome', 'login']);
  expect(mocks.authenticate).not.toHaveBeenCalled();

  await render({ isAuthenticated: true });
  expect(screens()).toEqual([]);
  expect(recovery().description).toContain('Too many attempts');
});

it('stays locked when the setting cannot be read', async () => {
  mocks.isSecureStoreBroken = true;
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  await render({ isAuthenticated: true });
  expect(screens()).toEqual([]);
});

it.each([
  ['user_cancel', 'cancelled'],
  ['not_enrolled', 'device settings'],
  ['authentication_failed', 'could not verify'],
])('explains %s and unlocks on another try', async (error, text) => {
  mocks.authenticate.mockResolvedValueOnce({ success: false, error });
  await render({ isAuthenticated: true });
  expect(recovery().description).toContain(text);
  expect(mocks.hideSplash).toHaveBeenCalled();

  await press('Try again');
  expect(screens()).toContain('(protected)');
});

const confirmReset = () =>
  act(async () => {
    const actions = mocks.alert.mock.lastCall?.[0].actions;
    actions?.find((a: { text: string }) => a.text === 'Log out').onPress();
  });

it('logs out, clears the device and starts again', async () => {
  mocks.secure.set('guallet_cookie', 'session');
  mocks.secure.set('guallet_session_data', 'user');
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  await render({ isAuthenticated: true });
  await press('Log out and clear app data');
  expect(mocks.auth.logout).not.toHaveBeenCalled();
  await confirmReset();

  expect(mocks.auth.logout).toHaveBeenCalledOnce();
  expect([...mocks.secure]).toEqual([
    ['guallet_cookie', '{}'],
    ['guallet_session_data', '{}'],
  ]);
  expect(mocks.clearAsyncStorage).toHaveBeenCalledOnce();
  expect(mocks.reload).toHaveBeenCalledOnce();
});

it('still clears local data when remote logout rejects', async () => {
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  await render({
    isAuthenticated: true,
    logout: vi.fn().mockRejectedValue(new Error('offline')),
  });
  await press('Log out and clear app data');
  await confirmReset();
  expect(mocks.clearAsyncStorage).toHaveBeenCalledOnce();
  expect(mocks.reload).toHaveBeenCalledOnce();
});

it('clears the device without waiting for a server that does not answer', async () => {
  vi.useFakeTimers();
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  await render({ isAuthenticated: true, logout: () => new Promise(() => {}) });
  await press('Log out and clear app data');
  await confirmReset();
  expect(mocks.reload).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(mocks.secure.has(lockKey)).toBe(false);
  expect(mocks.reload).toHaveBeenCalledOnce();
});

it('stays locked and says so when the device cannot be cleared', async () => {
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  mocks.clearAsyncStorage.mockRejectedValueOnce(new Error('disk'));
  await render({ isAuthenticated: true });
  await press('Log out and clear app data');
  await confirmReset();
  expect(mocks.secure.get(lockKey)).toBe('on');
  expect(mocks.reload).not.toHaveBeenCalled();
  expect(screens()).toEqual([]);
  expect(mocks.alert.mock.lastCall?.[0].title).toContain('Couldn’t clear');
});

it('stays locked when the session cannot be removed', async () => {
  mocks.secure.set('guallet_cookie', 'session');
  mocks.isCookieStuck = true;
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  await render({ isAuthenticated: true });
  await press('Log out and clear app data');
  await confirmReset();
  expect(mocks.secure.get(lockKey)).toBe('on');
  expect(mocks.reload).not.toHaveBeenCalled();
});

it('offers no sign-in until the reset ends, or fails and is retried', async () => {
  let failClear!: (error: Error) => void;
  mocks.clearAsyncStorage.mockReturnValueOnce(
    new Promise((_, reject) => {
      failClear = reject;
    }),
  );
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  await render({ isAuthenticated: true });
  await press('Log out and clear app data');
  await confirmReset();
  // The sign-out takes effect before the rest is cleared.
  await render({ isAuthenticated: false });
  expect(screens()).toEqual([]);

  await act(async () => failClear(new Error('disk')));
  expect(screens()).toEqual([]);
  await press('Log out and clear app data');
  await confirmReset();
  expect(mocks.reload).toHaveBeenCalledOnce();
});

it('waits to ask until the app is open', async () => {
  mocks.appState = 'background';
  await render({ isAuthenticated: true });
  expect(screens()).toEqual([]);
  expect(mocks.authenticate).not.toHaveBeenCalled();
  await setAppState('active');
  expect(mocks.authenticate).toHaveBeenCalledOnce();
  expect(screens()).toContain('(protected)');
});

it('does not ask again by itself after the prompt closes', async () => {
  mocks.authenticate.mockResolvedValue({
    success: false,
    error: 'user_cancel',
  });
  await render({ isAuthenticated: true });
  // iOS, while it shows the prompt.
  await setAppState('inactive');
  await setAppState('active');
  expect(mocks.authenticate).toHaveBeenCalledOnce();
});

it('offers another try when the check was lost in the background', async () => {
  vi.useFakeTimers();
  let answerLate!: (result: object) => void;
  mocks.authenticate.mockReturnValueOnce(
    new Promise((resolve) => {
      answerLate = resolve;
    }),
  );
  await render({ isAuthenticated: true });
  await setAppState('background');
  await setAppState('active');
  expect(recovery()).toBeUndefined();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
  expect(recovery().description).toContain('cancelled');

  // The lost one fails after all, during the second one.
  let finish!: (result: object) => void;
  mocks.authenticate.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await press('Try again');
  await act(async () => answerLate({ success: false, error: 'lockout' }));
  expect(recovery()).toBeUndefined();
  await act(async () => finish({ success: true }));
  expect(screens()).toContain('(protected)');
});

it('ignores a lost check that succeeds during a reset', async () => {
  vi.useFakeTimers();
  let answerLate!: (result: object) => void;
  mocks.authenticate.mockReturnValueOnce(
    new Promise((resolve) => {
      answerLate = resolve;
    }),
  );
  await render({ isAuthenticated: true, logout: () => new Promise(() => {}) });
  await setAppState('background');
  await setAppState('active');
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
  await press('Log out and clear app data');
  await confirmReset();
  await act(async () => answerLate({ success: true }));
  expect(screens()).toEqual([]);
});

it('goes off with the session after signing out', async () => {
  await render({ isAuthenticated: true });
  await signOut();
  // Without a connection the session stays, and so does the lock.
  expect(mocks.secure.get(lockKey)).toBe('on');
  await render({ isAuthenticated: false });
  expect(mocks.secure.has(lockKey)).toBe(false);
});

it('stays on when the session ends by itself', async () => {
  await render({ isAuthenticated: true });
  await render({ isAuthenticated: false });
  expect(mocks.secure.get(lockKey)).toBe('on');
});

it('keeps a session that arrives during the reset off the device', async () => {
  mocks.authenticate.mockResolvedValue({ success: false, error: 'unknown' });
  mocks.clearAsyncStorage.mockImplementationOnce(() =>
    sessionStorage.setItemAsync?.('guallet_session_data', 'late'),
  );
  await render({ isAuthenticated: true });
  await press('Log out and clear app data');
  await confirmReset();
  expect(mocks.secure.get('guallet_session_data')).toBe('{}');
});

it('turns on only after a face or fingerprint is confirmed', async () => {
  mocks.secure.clear();
  await render({ isAuthenticated: true });
  mocks.authenticate.mockResolvedValueOnce({
    success: false,
    error: 'user_cancel',
  });
  await act(async () => lockSwitch().onValueChange(true));
  expect(lockSwitch().value).toBe(false);
  expect(mocks.secure.has(lockKey)).toBe(false);

  await act(async () => lockSwitch().onValueChange(true));
  expect(mocks.authenticate).toHaveBeenLastCalledWith(
    expect.objectContaining({ disableDeviceFallback: true }),
  );
  expect(lockSwitch().value).toBe(true);
  expect(mocks.secure.get(lockKey)).toBe('on');
  // It asks at the next start, not now.
  expect(screens()).toContain('(protected)');
});

it('turns off without a check, also without any fingerprint left', async () => {
  await render({ isAuthenticated: true });
  mocks.isEnrolled = false;
  await setAppState('active');
  expect(lockSwitch().disabled).toBe(false);
  await act(async () => lockSwitch().onValueChange(false));
  expect(mocks.secure.has(lockKey)).toBe(false);
  expect(mocks.authenticate).toHaveBeenCalledOnce();
});

it('explains why it is unavailable and notices a new fingerprint', async () => {
  mocks.secure.clear();
  mocks.hasHardware = false;
  await render({ isAuthenticated: true });
  expect(lockSwitch()).toMatchObject({
    disabled: true,
    accessibilityHint: expect.stringContaining('no face or fingerprint reader'),
  });

  // iOS, after refusing the Face ID permission.
  mocks.types = [2];
  await setAppState('active');
  expect(lockSwitch()).toMatchObject({
    disabled: true,
    accessibilityHint: expect.stringContaining('Allow Guallet to use Face ID'),
  });

  mocks.hasHardware = true;
  mocks.isEnrolled = false;
  await setAppState('active');
  expect(lockSwitch()).toMatchObject({
    disabled: true,
    accessibilityHint: expect.stringContaining('Set up a face or fingerprint'),
  });

  mocks.isEnrolled = true;
  await setAppState('active');
  expect(lockSwitch().disabled).toBe(false);
});
