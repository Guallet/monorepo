// @vitest-environment jsdom
import { clickSubmit, renderScreen } from '@/test/renderScreen';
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
};

afterEach(() => vi.unstubAllEnvs());

async function renderEditScreen() {
  const get = vi.fn(async () => ({ ...subscription }));
  const update = vi.fn().mockResolvedValue(subscription);
  const rendered = await renderScreen(
    <EditSubscriptionScreen subscriptionId="subscription" />,
    {
      subscriptions: { get, update },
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
