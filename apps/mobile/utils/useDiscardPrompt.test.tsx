import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

interface Action {
  text: string;
  onPress?: () => void;
}
const mocks = vi.hoisted(() => ({ alert: vi.fn(), preventRemove: vi.fn() }));
vi.mock('@guallet/luna-mobile', () => ({ useAlert: () => mocks.alert }));
vi.mock('expo-router/react-navigation', () => ({
  usePreventRemove: mocks.preventRemove,
}));

import { useDiscardPrompt } from './useDiscardPrompt';

function Form(props: Readonly<Parameters<typeof useDiscardPrompt>[0]>) {
  useDiscardPrompt(props);
  return null;
}

let renderer: ReactTestRenderer;
const show = (props: Parameters<typeof useDiscardPrompt>[0]) =>
  act(() => {
    renderer = create(<Form {...props} />);
  });
const isHeld = () => mocks.preventRemove.mock.lastCall![0] as boolean;
/** What the router does when the user goes back from a held screen. */
const goBack = () => {
  const repeat = vi.fn();
  act(() => mocks.preventRemove.mock.lastCall![1]({ data: {}, repeat }));
  return repeat;
};
const choose = (label: string) => {
  const { actions } = mocks.alert.mock.lastCall![0] as { actions: Action[] };
  act(() => actions.find(({ text }) => text === label)!.onPress?.());
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(() => {
  act(() => renderer.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('leaves without asking when nothing changed', () => {
  show({ isDirty: false });
  expect(isHeld()).toBe(false);
});

it('goes on with what the user asked for after discarding the changes', () => {
  show({ isDirty: true });
  expect(isHeld()).toBe(true);
  const repeat = goBack();
  expect(repeat).not.toHaveBeenCalled();

  choose('Discard changes');
  expect(repeat).toHaveBeenCalledOnce();
  expect(isHeld()).toBe(false);
});

it('stays when the user keeps editing', () => {
  show({ isDirty: true });
  const repeat = goBack();
  choose('Keep editing');
  expect(repeat).not.toHaveBeenCalled();
  expect(isHeld()).toBe(true);
});

it('holds the screen without asking while it saves', () => {
  show({ isDirty: false, isPending: true });
  expect(isHeld()).toBe(true);
  goBack();
  expect(mocks.alert).not.toHaveBeenCalled();
});
