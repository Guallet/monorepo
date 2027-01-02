// @vitest-environment jsdom
import { clickSubmit, renderScreen } from '@/test/renderScreen';
import type { SavingGoalDto } from '@guallet/api-client';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SavingGoalForm } from './SavingGoalForm';

const account = (id: string, amount: number, currency: string) => ({
  id,
  name: id,
  currency,
  type: 'savings',
  balance: { amount, currency },
  institutionId: null,
});
// A bank sync changed the first account to euros, and the goal kept pounds.
const goal = {
  id: 'goal',
  name: 'Holiday',
  description: null,
  targetAmount: 1000,
  currency: 'GBP',
  targetDate: null,
  accounts: ['Synced', 'Joint'],
} as SavingGoalDto;

async function openEditor() {
  const client = {
    accounts: {
      getAll: vi
        .fn()
        .mockResolvedValue([
          account('Synced', 300, 'EUR'),
          account('Joint', 200, 'GBP'),
          account('Other', 50, 'GBP'),
        ]),
    },
    user: {
      getUserSettings: vi.fn().mockResolvedValue({
        currencies: { default_currency: 'USD', preferred_currencies: [] },
      }),
    },
    savingGoals: { update: vi.fn().mockResolvedValue(goal) },
  };
  const { user } = await renderScreen(
    <SavingGoalForm savingGoal={goal} onCancel={() => undefined} />,
    client,
  );
  await screen.findByRole('checkbox', { name: /Synced/ });
  return { user, update: client.savingGoals.update };
}

describe('SavingGoalForm', () => {
  it('keeps the currency of a goal whose accounts mix currencies', async () => {
    const { user, update } = await openEditor();

    expect(screen.getByText('£200.00 linked')).toBeTruthy();
    const name = screen.getByDisplayValue('Holiday');
    await user.clear(name);
    await user.type(name, 'Trip');
    await clickSubmit(user, 'Save changes');

    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(JSON.stringify(update.mock.calls[0])).toContain('"currency":"GBP"');
    expect(JSON.stringify(update.mock.calls[0])).toContain('"name":"Trip"');
  });

  it('follows the accounts that stay linked', async () => {
    const { user, update } = await openEditor();

    await user.click(screen.getByRole('checkbox', { name: /Joint/ }));
    expect(screen.getByText('€300.00 linked')).toBeTruthy();
    await clickSubmit(user, 'Save changes');

    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(JSON.stringify(update.mock.calls[0])).toContain('"currency":"EUR"');
  });
});
