import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ApiError } from '@guallet/api-client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: { user: null as object | null, isError: false, refetch: vi.fn() },
  settings: null as object | null,
  updateUser: vi.fn(),
  updateSettings: vi.fn(),
  deleteAccount: vi.fn(),
  signOut: vi.fn(),
  back: vi.fn(),
  toastError: vi.fn(),
  preventRemove: vi.fn(),
  success: vi.fn(),
  alert: vi.fn(),
}));

vi.mock('react-native', () => ({ ActivityIndicator: 'activity-indicator' }));
vi.mock('expo-router', () => {
  const router = { back: mocks.back };
  return { useRouter: () => router };
});
vi.mock('expo-router/react-navigation', () => ({
  usePreventRemove: mocks.preventRemove,
}));
vi.mock('@/features/app-lock/AppLockProvider', () => ({
  useAppLock: () => ({ signOut: mocks.signOut }),
}));
vi.mock('@guallet/api-react', () => ({
  useUser: () => mocks.user,
  useUserMutations: () => ({
    updateUserMutation: { mutateAsync: mocks.updateUser },
    deleteUserAccountMutation: { mutateAsync: mocks.deleteAccount },
  }),
  useUserSettingsMutations: () => ({
    updateUserSettingsMutation: { mutateAsync: mocks.updateSettings },
  }),
}));
vi.mock('@guallet/luna-mobile/icons', () => ({ MailIcon: 'icon' }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    useAlert: () => mocks.alert,
    useToast: () => ({ success: mocks.success, error: mocks.toastError }),
    Button: 'luna-button',
    KeyboardAwareScrollView: 'scroll-view',
    Label: 'label',
    TextInput: 'text-input',
    Title: 'title',
  };
});
vi.mock('@/components/layout/AppScreen', () => ({
  AppScreen: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/components/ui/SelectionSheet', () => ({
  SelectionSheet: 'selection-sheet',
}));
vi.mock('@/features/settings/components/SettingsRow', () => ({
  SettingsRow: 'settings-row',
}));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ settings: mocks.settings }),
}));

import { EmailLanguageRow } from '@/features/settings/components/EmailLanguageRow';
import { CloseAccountScreen } from './CloseAccountScreen';
import { EditProfileScreen } from './EditProfileScreen';

/** Mocked host components are string tags that React Native types do not list. */
const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;

const show = (screen: ReactNode) =>
  act(async () => {
    renderer = create(<>{screen}</>);
  });
const button = (text: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(({ props }) => props.children === text)?.props;
const press = (text: string) => act(async () => button(text)?.onClick());
const inputs = () => renderer.root.findAllByType(host('text-input'));
const type = (text: string) =>
  act(async () => inputs()[0].props.onChangeText(text));
const errors = () =>
  renderer.root.findAllByProps({ accessibilityRole: 'alert' }).length;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.user = {
    user: { name: 'Ana', email: 'ana@example.com', profile_src: null },
    isError: false,
    refetch: vi.fn(),
  };
  mocks.settings = { language: 'en' };
});
afterEach(() => {
  act(() => renderer.unmount());
  vi.resetAllMocks();
});

it('saves a new name and goes back', async () => {
  await show(<EditProfileScreen />);
  expect(inputs()[1].props).toMatchObject({
    disabled: true,
    value: 'ana@example.com',
  });
  await type(' Ana María ');
  await press('Save changes');
  expect(mocks.updateUser).toHaveBeenCalledWith({ name: 'Ana María' });
  expect(mocks.success).toHaveBeenCalled();
  expect(mocks.back).toHaveBeenCalled();
});

it('cannot be left while it saves', async () => {
  let finish!: () => void;
  mocks.updateUser.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  await show(<EditProfileScreen />);
  await type('Ana María');
  await press('Save changes');
  expect(mocks.preventRemove.mock.lastCall?.[0]).toBe(true);
  await act(async () => finish());
  expect(mocks.preventRemove.mock.lastCall?.[0]).toBe(false);
  expect(mocks.back).toHaveBeenCalledOnce();
});

it('refuses a short name', async () => {
  await show(<EditProfileScreen />);
  await type('A ');
  await press('Save changes');
  expect(inputs()[0].props.error).toBe('Enter at least 2 characters.');
  expect(mocks.updateUser).not.toHaveBeenCalled();
});

it('keeps the new name when saving fails, for another try', async () => {
  mocks.updateUser.mockRejectedValueOnce(new Error('offline'));
  await show(<EditProfileScreen />);
  await type('Ana María');
  await press('Save changes');
  expect(errors()).toBe(1);
  expect(mocks.back).not.toHaveBeenCalled();
  expect(inputs()[0].props.value).toBe('Ana María');
  await press('Save changes');
  expect(mocks.back).toHaveBeenCalledOnce();
});

it('offers to load the profile again', async () => {
  mocks.user = { user: null, isError: true, refetch: vi.fn() };
  await show(<EditProfileScreen />);
  expect(inputs()).toEqual([]);
  await press('Try again');
  expect(mocks.user.refetch).toHaveBeenCalledOnce();
});

it('closes the account only after typing the phrase, then signs out', async () => {
  await show(<CloseAccountScreen />);
  await type('close my');
  expect(button('Close my account')?.disabled).toBe(true);
  await press('Close my account');
  expect(mocks.deleteAccount).not.toHaveBeenCalled();

  await type('Close my account ');
  expect(button('Close my account')?.disabled).toBe(false);
  await press('Close my account');
  expect(mocks.deleteAccount).toHaveBeenCalledOnce();
  expect(mocks.signOut).toHaveBeenCalledOnce();
});

it('prevents back navigation until the deletion request finishes', async () => {
  let finish!: () => void;
  mocks.deleteAccount.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  await show(<CloseAccountScreen />);
  await type('close my account');
  await press('Close my account');
  expect(mocks.preventRemove.mock.lastCall?.[0]).toBe(true);
  await act(async () => finish());
  expect(mocks.preventRemove.mock.lastCall?.[0]).toBe(false);
});

it('stays signed in when the account could not be closed', async () => {
  mocks.deleteAccount.mockRejectedValue(new Error('offline'));
  await show(<CloseAccountScreen />);
  await type('close my account');
  await press('Close my account');
  expect(errors()).toBe(1);
  expect(mocks.signOut).not.toHaveBeenCalled();
  expect(button('Close my account')?.disabled).toBe(false);
});

it('signs out without claiming the account is closed on a 401', async () => {
  mocks.deleteAccount.mockRejectedValue(new ApiError('', 401));
  await show(<CloseAccountScreen />);
  await type('close my account');
  await press('Close my account');
  expect(errors()).toBe(0);
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.toastError).toHaveBeenCalledOnce();
  expect(mocks.signOut).toHaveBeenCalledOnce();
});

const select = (id: string) =>
  act(async () =>
    renderer.root.findByType(host('selection-sheet')).props.onSelect(id),
  );

it('saves another language for the emails', async () => {
  await show(<EmailLanguageRow />);
  expect(renderer.root.findByType(host('settings-row')).props.value).toBe(
    'English',
  );
  await select('en');
  expect(mocks.updateSettings).not.toHaveBeenCalled();
  await select('es');
  expect(mocks.updateSettings).toHaveBeenCalledWith({ language: 'es' });
  expect(mocks.alert).not.toHaveBeenCalled();
});

it('says when the language could not be saved', async () => {
  mocks.updateSettings.mockRejectedValue(new Error('offline'));
  await show(<EmailLanguageRow />);
  await select('es');
  expect(mocks.alert).toHaveBeenCalledOnce();
});
