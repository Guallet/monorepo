import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavingGoalDto } from '@guallet/api-client';

const mocks = vi.hoisted(() => ({
  accounts: [
    { id: 'account-1', name: 'Savings', currency: 'EUR' },
    { id: 'account-2', name: 'Pounds', currency: 'GBP' },
  ],
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock('react-native', () => ({
  KeyboardAvoidingView: 'keyboard-avoiding-view',
  Platform: { OS: 'ios' },
  Pressable: 'pressable',
  ScrollView: 'scroll-view',
  StyleSheet: { create: (styles: unknown) => styles },
  Text: 'text',
  TextInput: 'text-input',
  View: 'view',
}));
vi.mock('@react-native-community/datetimepicker', () => ({
  default: 'date-time-picker',
}));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@guallet/api-react', () => ({
  useAccounts: () => ({ accounts: mocks.accounts }),
  useSavingGoalMutations: () => ({
    createSavingGoalMutation: { mutateAsync: mocks.create },
    updateSavingGoalMutation: { mutateAsync: mocks.update },
  }),
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return { useTheme: () => DefaultTheme, Button: 'luna-button' };
});
vi.mock('./GoalAccountsSheet', () => ({ GoalAccountsSheet: 'accounts-sheet' }));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ dateFormat: 'DD/MM/YYYY' }),
}));

import { GoalForm } from './GoalForm';

const goal = {
  id: 'goal-1',
  name: 'Trip',
  description: 'Beach',
  targetAmount: 100,
  currency: 'EUR',
  targetDate: '2031-05-20T23:59:59.999Z',
  accounts: ['account-1'],
} as SavingGoalDto;

/** Mocked host components are string tags that React Native types do not list. */
const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;

const show = (shown: SavingGoalDto | null) => {
  const form = <GoalForm goal={shown} onSaved={() => {}} />;
  act(() => {
    if (renderer) renderer.update(form);
    else renderer = create(form);
  });
};
const labelled = (accessibilityLabel: string) =>
  renderer.root.findByProps({ accessibilityLabel });
const type = (label: string, text: string) =>
  act(() => labelled(label).props.onChangeText(text));
const press = (label: string) => act(() => labelled(label).props.onPress());
const pickDate = (date: Date) => {
  press('Select target date');
  act(() =>
    renderer.root
      .findByType(host('date-time-picker'))
      .props.onChange({ type: 'set' }, date),
  );
};
const shownDate = () =>
  labelled('Select target date').findByType(host('text')).props.children;
const save = () =>
  act(async () => {
    renderer.root.findByType(host('luna-button')).props.onClick();
  });
const sent = () => mocks.update.mock.lastCall?.[0].request;

const unchanged = {
  targetAmount: 100,
  currency: 'EUR',
  accounts: ['account-1'],
};

describe.each(['UTC', 'Europe/Madrid', 'America/New_York'])(
  'GoalForm in %s',
  (timeZone) => {
    beforeEach(() => {
      vi.stubEnv('TZ', timeZone);
      Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    });
    afterEach(() => {
      act(() => renderer.unmount());
      renderer = undefined as unknown as ReactTestRenderer;
      vi.clearAllMocks();
      vi.unstubAllEnvs();
    });

    it('sends only the name when the goal is renamed', async () => {
      show(goal);
      type('Goal name', 'Long trip');
      await save();
      expect(sent()).toEqual({ ...unchanged, name: 'Long trip' });
    });

    it('renames an older goal that mixes currencies', async () => {
      const accounts = ['account-1', 'account-2'];
      show({ ...goal, currency: 'GBP', accounts });
      type('Goal name', 'Long trip');
      await save();
      expect(sent()).toMatchObject({ currency: 'GBP', accounts });
    });

    it('refuses to link accounts in two currencies', async () => {
      show(goal);
      act(() =>
        renderer.root
          .findByType(host('accounts-sheet'))
          .props.onApply(['account-1', 'account-2']),
      );
      await save();
      expect(mocks.update).not.toHaveBeenCalled();
      expect(JSON.stringify(renderer.toJSON())).toContain(
        'Select accounts in the same currency.',
      );
    });

    it('leaves out undone edits when a newer goal arrives', async () => {
      show(goal);
      type('Goal description', 'Beach trip');
      type('Goal description', 'Beach');
      press('Clear target date');
      pickDate(new Date(2031, 4, 20, 7, 30));
      type('Goal name', 'Long trip');
      show({ ...goal, description: 'City', targetDate: null });
      await save();
      expect(sent()).toEqual({ ...unchanged, name: 'Long trip' });
    });

    it('compares with a newer goal that arrived before the first edit', async () => {
      show(goal);
      show({ ...goal, description: 'City', targetDate: null });
      expect(labelled('Goal description').props.value).toBe('City');
      type('Goal description', 'Beach');
      await save();
      expect(sent()).toEqual({
        ...unchanged,
        name: 'Trip',
        description: 'Beach',
      });
    });

    it('sends cleared fields', async () => {
      show(goal);
      type('Goal description', '');
      press('Clear target date');
      await save();
      expect(sent()).toMatchObject({ description: '', targetDate: null });
    });

    it('shows and saves the day that was picked', async () => {
      show(goal);
      expect(shownDate()).toBe('20/05/2031');
      pickDate(new Date(2031, 5, 1, 7, 30));
      expect(shownDate()).toBe('01/06/2031');
      await save();
      expect(sent().targetDate).toEqual(new Date('2031-06-01T23:59:59.999Z'));
    });

    it('creates a goal with its description and date', async () => {
      show(null);
      type('Goal name', 'Trip');
      type('Target amount', '100');
      type('Goal description', ' Beach ');
      pickDate(new Date(2031, 4, 20, 7, 30));
      act(() =>
        renderer.root
          .findByType(host('accounts-sheet'))
          .props.onApply(['account-1']),
      );
      await save();
      expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
        request: {
          ...unchanged,
          name: 'Trip',
          description: 'Beach',
          targetDate: new Date('2031-05-20T23:59:59.999Z'),
        },
      });
    });
  },
);
