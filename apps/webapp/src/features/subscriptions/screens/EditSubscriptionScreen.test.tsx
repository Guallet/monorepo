// @vitest-environment jsdom
import { clickSubmit, renderScreen } from '@/test/renderScreen';
import { useAccountMutations, useSubscription } from '@guallet/api-react';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { EditSubscriptionScreen } from './EditSubscriptionScreen';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => undefined,
}));

const subscription = {
  id: 'subscription',
  name: 'Netflix',
  amount: 10,
  currency: 'GBP',
  cadence: 'monthly',
  type: 'subscription',
  startDate: '2026-01-05',
  imageUrl: '',
  accountId: 'current',
};

afterEach(() => vi.unstubAllEnvs());

async function renderEditScreen() {
  const get = vi.fn(async () => ({ ...subscription }));
  const update = vi.fn().mockResolvedValue(subscription);
  const rendered = await renderScreen(
    <EditSubscriptionScreen subscriptionId="subscription" />,
    {
      subscriptions: { get, update },
      accounts: {
        getAll: vi.fn().mockResolvedValue([
          { id: 'current', name: 'Current', type: 'current-account' },
          { id: 'card', name: 'Card', type: 'credit-card' },
        ]),
      },
      user: {
        getUserSettings: vi.fn().mockResolvedValue({
          currencies: { default_currency: 'GBP', preferred_currencies: [] },
        }),
      },
    },
  );
  return { ...rendered, get, update };
}

it('keeps and saves the edits, also after the subscription loads again', async () => {
  const { user, queryClient, get, update } = await renderEditScreen();

  await user.type(await screen.findByDisplayValue('Netflix'), ' HD');
  subscription.amount = 12;
  await queryClient.refetchQueries({ queryKey: ['subscriptions'] });
  expect(get).toHaveBeenCalledTimes(2);
  await clickSubmit(user, 'Save changes');

  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(JSON.stringify(update.mock.calls[0])).toContain('"Netflix HD"');
});

it('sends the account only if the user changed it', async () => {
  const { user, update } = await renderEditScreen();
  update.mockRejectedValueOnce(new Error('No answer'));

  await user.type(await screen.findByDisplayValue('Netflix'), ' HD');
  await clickSubmit(user, 'Save changes');
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(update.mock.calls[0][0].dto).not.toHaveProperty('accountId');

  // A failed save may have stored the other account.
  const account = screen.getByDisplayValue('Current');
  await user.click(account);
  await user.click(await screen.findByRole('option', { name: /Card/ }));
  update.mockRejectedValueOnce(new Error('No answer'));
  await clickSubmit(user, 'Save changes');
  await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  await user.click(account);
  await user.click(await screen.findByRole('option', { name: /Current/ }));
  await clickSubmit(user, 'Save changes');
  await waitFor(() => expect(update).toHaveBeenCalledTimes(3));
  expect(update.mock.calls[2][0].dto).toHaveProperty('accountId', 'current');
});

it('shows the linked account and saves another, or none', async () => {
  const { user, update } = await renderEditScreen();
  const savedAs = (accountId: string | null) =>
    waitFor(() =>
      expect(update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          dto: expect.objectContaining({ accountId }),
        }),
      ),
    );

  const account = await screen.findByDisplayValue('Current');
  await user.click(account);
  await user.click(await screen.findByRole('option', { name: /Card/ }));
  await clickSubmit(user, 'Save changes');
  await savedAs('card');

  // Choosing the selected account again clears it.
  await user.click(account);
  await user.click(await screen.findByRole('option', { name: /Card/ }));
  await clickSubmit(user, 'Save changes');
  await savedAs(null);
});

it('forgets a deleted account, also in cached subscriptions', async () => {
  function DeleteThenEdit() {
    const { deleteAccountMutation } = useAccountMutations();
    const cached = useSubscription('subscription').subscription;
    if (!cached) return null;
    if (deleteAccountMutation.isSuccess) {
      return <EditSubscriptionScreen subscriptionId="subscription" />;
    }
    return (
      <button onClick={() => deleteAccountMutation.mutate({ id: 'current' })}>
        Delete account
      </button>
    );
  }
  // The refetch after the deletion never answers.
  const get = vi
    .fn(() => new Promise(() => undefined))
    .mockResolvedValueOnce({ ...subscription });
  const update = vi.fn().mockResolvedValue(subscription);
  const { user } = await renderScreen(<DeleteThenEdit />, {
    subscriptions: { get, update },
    accounts: {
      getAll: vi.fn().mockResolvedValue([]),
      delete: vi.fn().mockResolvedValue({}),
    },
    user: {
      getUserSettings: vi.fn().mockResolvedValue({
        currencies: { default_currency: 'GBP', preferred_currencies: [] },
      }),
    },
  });

  await user.click(await screen.findByText('Delete account'));
  await screen.findByDisplayValue('Netflix');
  await clickSubmit(user, 'Save changes');

  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(update.mock.calls[0][0].dto).not.toHaveProperty('accountId');
});

it.each(['America/New_York', 'UTC', 'Europe/Madrid'])(
  'shows the saved start date and saves a new one in %s',
  async (timeZone) => {
    vi.stubEnv('TZ', timeZone);
    const { user, update } = await renderEditScreen();

    const startDate = await screen.findByDisplayValue('January 5, 2026');
    await user.clear(startDate);
    await user.type(startDate, 'January 4, 2026');
    await user.tab();
    await clickSubmit(user, 'Save changes');

    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(JSON.stringify(update.mock.calls[0])).toContain(
      '"startDate":"2026-01-04"',
    );
  },
);
