// @vitest-environment jsdom
import { clickSubmit, renderScreen } from '@/test/renderScreen';
import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddTransactionScreen } from './AddTransactionScreen';
import { EditTransactionScreen } from './EditTransactionScreen';

vi.mock('@tanstack/react-router', () => ({
  Link: () => null,
  useNavigate: () => () => undefined,
}));

const account = (id: string, name: string, currency: string) => ({
  id,
  name,
  currency,
  type: 'current-account',
  balance: { amount: 0, currency },
  institutionId: null,
});
const accounts = [
  account('gbp', 'Main', 'GBP'),
  account('gbp-2', 'Joint', 'GBP'),
  account('eur', 'Spain', 'EUR'),
];
// Paid in dollars from an account in pounds.
const transaction = {
  id: 'transaction',
  accountId: 'gbp',
  description: 'Hotel',
  notes: null,
  amount: -100,
  currency: 'USD',
  date: '2026-12-10T15:30:00.000Z',
  categoryId: null,
};

function fakeClient() {
  return {
    accounts: {
      getAll: vi.fn().mockResolvedValue(accounts),
      get: vi.fn(async (id: string) => accounts.find((a) => a.id === id)),
    },
    categories: { getAll: vi.fn().mockResolvedValue([]) },
    institutions: { getAll: vi.fn().mockResolvedValue([]) },
    user: {
      getUserSettings: vi.fn().mockResolvedValue({
        currencies: { default_currency: 'GBP', preferred_currencies: [] },
        language: 'en',
      }),
    },
    transactions: {
      get: vi.fn().mockResolvedValue(transaction),
      create: vi.fn().mockResolvedValue(transaction),
      update: vi.fn().mockResolvedValue(transaction),
      delete: vi.fn().mockResolvedValue(undefined),
    },
  };
}

async function openEditor() {
  const client = fakeClient();
  const view = await renderScreen(
    <EditTransactionScreen transactionId="transaction" />,
    client,
  );
  await screen.findByDisplayValue('Hotel');
  await waitFor(() => expect(accountInput()).toHaveProperty('value', 'Main'));
  return { client, ...view };
}

const accountInput = () => screen.getByRole('combobox', { name: /^Account/ });
const dateInput = () => screen.getByRole('textbox', { name: /^Date/ });

async function pickAccount(user: UserEvent, name: string) {
  await user.click(accountInput());
  // The name of an option starts with the initials in its avatar.
  await user.click(
    await screen.findByRole('option', { name: new RegExp(`${name}$`) }),
  );
}

async function typeDate(user: UserEvent, date: string) {
  await user.clear(dateInput());
  await user.type(dateInput(), date);
  await user.tab();
}

async function saveEdit(
  user: UserEvent,
  { transactions }: ReturnType<typeof fakeClient>,
) {
  await clickSubmit(user, 'Save changes');
  await waitFor(() => expect(transactions.update).toHaveBeenCalledOnce());
  return transactions.update.mock.calls[0][0].request;
}

describe('editing a transaction', () => {
  it('keeps the amount, currency and time when only the description changes', async () => {
    const { client, user } = await openEditor();
    await user.type(screen.getByDisplayValue('Hotel'), ' Roma');

    const request = await saveEdit(user, client);

    expect(request).toMatchObject({
      description: 'Hotel Roma',
      accountId: 'gbp',
      amount: -100,
      currency: 'USD',
    });
    expect(request).not.toHaveProperty('date');
  });

  it('saves a new date as that day at midnight UTC', async () => {
    const { client, user } = await openEditor();
    await typeDate(user, 'December 3, 2026');

    const request = await saveEdit(user, client);

    expect(request.date).toEqual(new Date('2026-12-03T00:00:00.000Z'));
  });

  it('moves the transaction, and takes the currency of the new account', async () => {
    const { client, user } = await openEditor();
    await pickAccount(user, 'Spain');

    expect(await saveEdit(user, client)).toMatchObject({
      accountId: 'eur',
      currency: 'EUR',
    });
  });

  it('keeps a foreign currency when both accounts use the same one', async () => {
    const { client, user } = await openEditor();
    await pickAccount(user, 'Joint');

    expect(await saveEdit(user, client)).toMatchObject({
      accountId: 'gbp-2',
      currency: 'USD',
    });
  });

  it('does not load the transaction again after deleting it', async () => {
    const { client, user, queryClient } = await openEditor();
    queryClient.setQueryData(['reports', 'cashflow'], {});
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = [...dialog.querySelectorAll('button')].find(
      (button) => button.textContent === 'Delete',
    );
    await user.click(confirm!);

    await waitFor(() =>
      expect(
        queryClient.getQueryState(['reports', 'cashflow'])?.isInvalidated,
      ).toBe(true),
    );
    expect(client.transactions.delete).toHaveBeenCalledWith('transaction');
    expect(client.transactions.get).toHaveBeenCalledOnce();
  });
});

describe('adding a transaction', () => {
  it('saves the chosen day and the currency of the account', async () => {
    const client = fakeClient();
    const { user, queryClient } = await renderScreen(
      <AddTransactionScreen />,
      client,
    );
    queryClient.setQueryData(['transactions', 'filter'], {});
    await waitFor(() => expect(client.accounts.getAll).toHaveBeenCalled());
    await pickAccount(user, 'Spain');
    await user.type(
      screen.getByRole('textbox', { name: /^Description/ }),
      'Café',
    );
    await typeDate(user, 'December 3, 2026');
    await clickSubmit(user, 'Save transaction');

    await waitFor(() =>
      expect(client.transactions.create).toHaveBeenCalledOnce(),
    );
    expect(client.transactions.create.mock.calls[0][0].request).toMatchObject({
      accountId: 'eur',
      currency: 'EUR',
      date: new Date('2026-12-03T00:00:00.000Z'),
    });
    await waitFor(() =>
      expect(
        queryClient.getQueryState(['transactions', 'filter'])?.isInvalidated,
      ).toBe(true),
    );
  });
});
