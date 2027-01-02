import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: false, isLoading: true },
  segments: ['login', 'register'],
  params: {} as { error?: string },
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
}));

vi.mock('react-native', () => ({
  ActivityIndicator: 'activity-indicator',
  StyleSheet: { create: (styles: unknown) => styles },
  View: 'view',
}));
vi.mock('expo-router', () => {
  const router = {
    replace: mocks.replace,
    back: mocks.back,
    canGoBack: mocks.canGoBack,
  };
  const navigation = { isReady: () => true, addListener: () => () => {} };
  return {
    useGlobalSearchParams: () => mocks.params,
    useNavigationContainerRef: () => navigation,
    usePathname: () => `/${mocks.segments.join('/')}`,
    useRouter: () => router,
    useSegments: () => mocks.segments,
  };
});
vi.mock('expo-router/stack', () => {
  const Stack = ({ children }: { children: ReactNode }) => children;
  return {
    Stack: Object.assign(Stack, {
      Protected: ({ children }: { children: ReactNode }) => children,
      Screen: 'screen',
    }),
  };
});
vi.mock('expo-splash-screen', () => ({
  hideAsync: async () => {},
  preventAutoHideAsync: async () => {},
}));
vi.mock('@guallet/auth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return { useTheme: () => DefaultTheme };
});
vi.mock('@/features/app-lock/AppLockProvider', () => ({
  useAppLock: () => ({ isLocked: false }),
}));
vi.mock('@/features/app-lock/LockScreen', () => ({ LockScreen: 'lock' }));
vi.mock('@/hooks/navigation-screen-options', () => ({
  useNavigationScreenOptions: () => ({}),
}));
vi.mock('./use-auth-destination', () => ({
  useAuthDestination: () => ({
    isInitialLinkReady: true,
    pendingDestination: null,
    clearPending: () => {},
  }),
}));

import { AuthNavigator } from './auth-navigator';

let renderer: ReactTestRenderer;
const show = (auth: typeof mocks.auth) =>
  act(async () => {
    mocks.auth = auth;
    if (renderer) renderer.update(<AuthNavigator />);
    else renderer = create(<AuthNavigator />);
  });
const screens = () =>
  renderer.root.findAllByType('screen' as unknown as ElementType);

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
afterEach(() => {
  act(() => renderer.unmount());
  renderer = undefined as unknown as ReactTestRenderer;
  vi.resetAllMocks();
  mocks.segments = ['login', 'register'];
  mocks.params = {};
});

it('keeps the screens while the session loads again', async () => {
  await show({ isAuthenticated: false, isLoading: true });
  expect(screens()).toEqual([]);

  await show({ isAuthenticated: false, isLoading: false });
  const [first] = screens();
  expect(first).toBeDefined();

  await show({ isAuthenticated: false, isLoading: true });
  expect(screens()[0]).toBe(first);
  expect(mocks.replace).not.toHaveBeenCalled();

  await show({ isAuthenticated: true, isLoading: false });
  expect(mocks.replace).toHaveBeenCalledOnce();
});

it.each([
  ['goes back to the form after Google refuses', 'access_denied', true, true],
  ['opens the login screen without one', 'access_denied', false, false],
  ['opens the login screen without an error', undefined, true, false],
])('%s', async (_name, error, canGoBack, goesBack) => {
  mocks.segments = ['login', 'callback'];
  mocks.params = { error };
  mocks.canGoBack.mockReturnValue(canGoBack);
  await show({ isAuthenticated: false, isLoading: false });

  expect(mocks.back).toHaveBeenCalledTimes(goesBack ? 1 : 0);
  expect(mocks.replace.mock.calls).toEqual(goesBack ? [] : [['/login']]);
});
