// @vitest-environment jsdom
import { type NotificationDto, NotificationType } from '@guallet/api-client';
import { BaseRow, SearchBoxInput } from '@guallet/ui-react';
import { Table } from '@mantine/core';
import { CashFlowRow } from '@/features/reports/CashFlow/CashFlowCategoryRow';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MonthSelectorHeader } from '@/components/MonthSelectorHeader/MonthSelectorHeader';
import { AccountPickerModal } from '@/features/accounts/components/AccountPicker/AccountPickerModal';
import { BudgetCard } from '@/features/budgets/components/BudgetCard';
import { CategoryPickerModal } from '@/features/categories/components/CategoryPicker/CategoryPickerModal';
import { NotificationRow } from '@/features/notifications/components/NotificationRow';
import { SavingGoalRow } from '@/features/savingGoals/components/SavingGoalRow';
import { renderScreen } from './renderScreen';

const userSettings = {
  getUserSettings: vi
    .fn()
    .mockResolvedValue({ currencies: { default_currency: 'GBP' } }),
};

describe('rows and cards that open something', () => {
  it('toggles a cash flow row once per Space or Enter press', async () => {
    const { user } = await renderScreen(
      <Table>
        <Table.Tbody>
          <CashFlowRow
            row={{
              currency: 'GBP',
              categoryId: 'food',
              categoryName: 'Food',
              isParent: true,
              totalTransactions: 0,
              values: [],
              subcategories: [],
            }}
          />
        </Table.Tbody>
      </Table>,
      {},
    );
    const button = screen.getByRole('button', { name: 'Food' });
    button.focus();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await user.keyboard(' ');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('{Enter}');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens a settings row with Enter and Space', async () => {
    const onClick = vi.fn();
    const { user } = await renderScreen(
      <BaseRow label="Language" value="English" onClick={onClick} />,
      {},
    );

    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Language/ }),
    );
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('presses once while the key is held', async () => {
    const onClick = vi.fn();
    const { user } = await renderScreen(
      <BaseRow label="Language" onClick={onClick} />,
      {},
    );

    await user.tab();
    await user.keyboard('{Enter>5/}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('leaves a row without an action out of the tab order', async () => {
    await renderScreen(<BaseRow label="Version" />, {});
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens a budget', async () => {
    const onClick = vi.fn();
    const { user } = await renderScreen(
      <BudgetCard budgetId="food" onClick={onClick} />,
      {
        budgets: {
          getById: vi.fn().mockResolvedValue({
            id: 'food',
            name: 'Food',
            amount: 100,
            spent: 25,
            currency: 'GBP',
            categories: [],
          }),
        },
      },
    );

    await screen.findByRole('button', { name: /Food/ });
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('opens a saving goal and keeps its other buttons apart', async () => {
    const onClick = vi.fn();
    const onEdit = vi.fn();
    const { user } = await renderScreen(
      <SavingGoalRow
        savingGoal={{
          id: 'goal',
          name: 'Holiday',
          currency: 'GBP',
          targetAmount: 100,
          accounts: [],
          priority: null,
          currentAmount: 10,
          progressPercentage: 10,
          isCompleted: false,
          isOverdue: false,
          remainingAmount: 90,
          daysRemaining: null,
        }}
        currency="GBP"
        onClick={onClick}
        onEdit={onEdit}
      />,
      { user: userSettings },
    );

    await user.tab();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    screen.getByRole('progressbar', { name: 'Holiday' });
  });

  it('opens a notification that has an action', async () => {
    const onClick = vi.fn();
    const notification: NotificationDto = {
      id: 'n1',
      message: 'Your bank needs you',
      icon: null,
      type: NotificationType.INFO,
      action: '/settings/connections',
      isRead: false,
      createdAt: '2026-01-01T00:00:00Z',
    };
    const { user } = await renderScreen(
      <NotificationRow
        notification={notification}
        onClick={onClick}
        onMarkAsRead={vi.fn()}
        onMarkAsUnread={vi.fn()}
        onDelete={vi.fn()}
        isUpdating={false}
        isDeleting={false}
      />,
      {},
    );

    screen.getByRole('button', { name: 'Your bank needs you' });
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledExactlyOnceWith(notification);
  });
});

describe('controls that show only an icon', () => {
  it('names the month arrows', async () => {
    const onDateChanged = vi.fn();
    const { user } = await renderScreen(
      <MonthSelectorHeader
        date={new Date(2026, 4, 10)}
        onDateChanged={onDateChanged}
      />,
      {},
    );

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(onDateChanged).toHaveBeenLastCalledWith(new Date(2026, 3, 1));
    screen.getByRole('button', { name: 'Next month' });
  });

  it('empties the search box', async () => {
    const onSearchQueryChanged = vi.fn();
    const { user } = await renderScreen(
      <SearchBoxInput
        query=""
        placeholder="Search accounts"
        debounceWait={0}
        onSearchQueryChanged={onSearchQueryChanged}
      />,
      {},
    );

    const box = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Search accounts',
    });
    await user.type(box, 'joint');
    await waitFor(() =>
      expect(onSearchQueryChanged).toHaveBeenLastCalledWith('joint'),
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Clear search' }),
    );
    await user.keyboard('{Enter}');
    expect(box.value).toBe('');
    expect(document.activeElement).toBe(box);
    await waitFor(() =>
      expect(onSearchQueryChanged).toHaveBeenLastCalledWith(''),
    );

    await user.type(box, 'joint');
    const clear = screen.getByRole('button', { name: 'Clear search' });
    // The section around it lets clicks through to the input by default. Tests
    // don't load the stylesheet that reads this.
    expect(
      clear
        .closest<HTMLElement>('.mantine-Input-wrapper')!
        .style.getPropertyValue('--input-right-section-pointer-events'),
    ).toBe('all');
    await user.click(clear);
    expect(box.value).toBe('');
  });
});

describe('pickers', () => {
  it('ticks a category with Space', async () => {
    const food = { id: 'food', name: 'Food', icon: 'x', colour: '#000' };
    const onSelectionChanged = vi.fn();
    const { user } = await renderScreen(
      <CategoryPickerModal
        mode="multiple"
        selectedCategories={[]}
        onSelectionChanged={onSelectionChanged}
        close={vi.fn()}
      />,
      { categories: { getAll: vi.fn().mockResolvedValue([food]) } },
    );

    (await screen.findByRole('treeitem')).focus();
    await user.keyboard(' ');
    await user.click(screen.getByRole('button', { name: 'Select categories' }));
    expect(onSelectionChanged).toHaveBeenCalledExactlyOnceWith([food]);
  });

  it('names each account checkbox and toggles it from the row', async () => {
    const account = {
      id: 'a1',
      name: 'Joint account',
      type: 'current-account',
      currency: 'GBP',
      balance: { amount: 0, currency: 'GBP' },
    };
    const { user } = await renderScreen(
      <AccountPickerModal
        accounts={[account as never]}
        selectedAccounts={[]}
        onSelectAccounts={vi.fn()}
        onCancel={vi.fn()}
      />,
      {
        accounts: {
          getAll: vi.fn().mockResolvedValue([account]),
          get: vi.fn().mockResolvedValue(account),
        },
        institutions: { getAll: vi.fn().mockResolvedValue([]) },
      },
    );

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', {
      name: /Joint account/,
    });
    await user.click(screen.getByText('Joint account'));
    expect(checkbox.checked).toBe(true);
    checkbox.focus();
    await user.keyboard(' ');
    expect(checkbox.checked).toBe(false);
  });
});
