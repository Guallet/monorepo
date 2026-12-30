// @vitest-environment jsdom
import { clickSubmit, renderScreen } from '@/test/renderScreen';
import { screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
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

it('keeps and saves the edits, also after the subscription loads again', async () => {
  const get = vi.fn(async () => ({ ...subscription }));
  const update = vi.fn().mockResolvedValue(subscription);
  const { user, queryClient } = await renderScreen(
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

  await user.type(await screen.findByDisplayValue('Netflix'), ' HD');
  subscription.amount = 12;
  await queryClient.refetchQueries({ queryKey: ['subscriptions'] });
  expect(get).toHaveBeenCalledTimes(2);
  await clickSubmit(user, 'Save changes');

  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(JSON.stringify(update.mock.calls[0])).toContain('"Netflix HD"');
});
