import type { Budget, Category, Transaction } from '@/db/types';

import { periodRange } from './dates';
import { spentByCategory, totalsInRange } from './stats';

/** Share of a budget at which the user is told. */
export const ALERT_LEVELS = [0.8, 1] as const;
export type AlertLevel = (typeof ALERT_LEVELS)[number];

/** The highest level that `after` has reached and `before` had not, or null. */
export function crossedLevel(before: number, after: number, limit: number): AlertLevel | null {
  if (limit <= 0) return null;
  let crossed: AlertLevel | null = null;
  for (const level of ALERT_LEVELS) {
    if (before < limit * level && after >= limit * level) crossed = level;
  }
  return crossed;
}

export type BudgetAlert = {
  /** null for the overall monthly budget. */
  category: Category | null;
  level: AlertLevel;
  spent: number;
  limit: number;
};

type BudgetState = { budgets: Budget[]; overallBudget: number | null; categories: Category[] };

/**
 * Compares this month's spending before and after a change and lists the budgets
 * that just reached 80% or 100%.
 */
export function budgetAlerts(
  before: Transaction[],
  after: Transaction[],
  { budgets, overallBudget, categories }: BudgetState,
  now: number = Date.now(),
): BudgetAlert[] {
  const { start, end } = periodRange('month', now);
  const alerts: BudgetAlert[] = [];

  if (overallBudget != null) {
    const spent = totalsInRange(after, start, end).spent;
    const level = crossedLevel(totalsInRange(before, start, end).spent, spent, overallBudget);
    if (level) alerts.push({ category: null, level, spent, limit: overallBudget });
  }

  const spentBefore = spentByCategory(before, start, end);
  const spentAfter = spentByCategory(after, start, end);
  for (const budget of budgets) {
    const category = categories.find((c) => c.id === budget.categoryId);
    if (!category) continue;
    const spent = spentAfter.get(budget.categoryId) ?? 0;
    const level = crossedLevel(spentBefore.get(budget.categoryId) ?? 0, spent, budget.monthlyLimit);
    if (level) alerts.push({ category, level, spent, limit: budget.monthlyLimit });
  }
  return alerts;
}
