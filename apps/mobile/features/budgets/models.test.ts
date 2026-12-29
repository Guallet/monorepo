import { describe, expect, it } from 'vitest';
import type { BudgetDto } from '@guallet/api-client';
import {
  getBudgetMetrics,
  getBudgetMonth,
  getMonthStart,
  shiftBudgetMonth,
} from './models';

describe('budget month navigation', () => {
  it('uses one-based API months across year boundaries', () => {
    const december = getMonthStart(new Date(2026, 11, 28));
    expect(getBudgetMonth(december)).toEqual({ month: 12, year: 2026 });
    expect(getBudgetMonth(shiftBudgetMonth(december, 1))).toEqual({
      month: 1,
      year: 2027,
    });
    expect(getBudgetMonth(shiftBudgetMonth(december, -12))).toEqual({
      month: 12,
      year: 2025,
    });
  });

  it('keeps recurring budgets visible when the selected month has no spending', () => {
    const budget: BudgetDto = {
      id: 'budget-one',
      name: 'Groceries',
      amount: 400,
      currency: 'GBP',
      spent: 0,
      categories: ['category-one'],
    };
    expect(getBudgetMetrics(budget)).toMatchObject({
      amount: 400,
      spent: 0,
      remaining: 400,
      percent: 0,
    });
  });

  it('classifies on-track, near-limit, and over-limit progress', () => {
    const budget: BudgetDto = {
      id: 'budget-one',
      name: 'Groceries',
      amount: 400,
      currency: 'GBP',
      spent: 200,
      categories: ['category-one'],
    };

    expect(getBudgetMetrics(budget)).toMatchObject({
      percent: 50,
      isNearLimit: false,
      isOverBudget: false,
    });
    expect(getBudgetMetrics({ ...budget, spent: 340 })).toMatchObject({
      percent: 85,
      isNearLimit: true,
      isOverBudget: false,
    });
    expect(getBudgetMetrics({ ...budget, spent: 450 })).toMatchObject({
      remaining: -50,
      percent: 112.5,
      isNearLimit: false,
      isOverBudget: true,
    });
  });
});

describe('budget spending precision', () => {
  const budget: BudgetDto = {
    id: 'budget-one',
    name: 'Groceries',
    amount: 0.3,
    currency: 'GBP',
    spent: 0.1 + 0.2,
    categories: ['category-one'],
  };

  it('leaves nothing over when the spending matches the budget', () => {
    expect(getBudgetMetrics(budget)).toMatchObject({
      spent: 0.3,
      remaining: 0,
      percent: 100,
    });
  });

  it('gives the same status however the spending was split', () => {
    const split = { ...budget, amount: 0.8, spent: 0.1 + 0.7 };
    expect(getBudgetMetrics(split)).toEqual(
      getBudgetMetrics({ ...split, spent: 0.8 }),
    );
  });

  it('still shows budgets in an unsupported currency', () => {
    expect(
      getBudgetMetrics({ ...budget, currency: 'ZZZ', amount: 5, spent: 2 }),
    ).toMatchObject({ spent: 2, remaining: 3 });
  });
});
