import type { Budget, Category, Transaction } from '@/db/types';

import { daysLeftInMonth, periodRange } from './dates';
import { MINOR_UNITS } from './format';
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
 * Compares this month's spending before and after a change and lists the budgets that just reached 80% or 100%.
 * The overall budget counts every expense, including those without a category. Budgets with alerts off are
 * skipped; changes that only touch other months produce nothing.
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
    if (!budget.alertsOn) continue;
    const category = categories.find((c) => c.id === budget.categoryId);
    if (!category) continue;
    const spent = spentAfter.get(budget.categoryId) ?? 0;
    const level = crossedLevel(spentBefore.get(budget.categoryId) ?? 0, spent, budget.monthlyLimit);
    if (level) alerts.push({ category, level, spent, limit: budget.monthlyLimit });
  }
  return alerts;
}

/** "2026-12" for the month that contains `now`. */
export function monthKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** The record key of an alert: month, budget and level. */
export function alertKey(alert: BudgetAlert, now: number): string {
  return `${monthKey(now)}:${alert.category?.id ?? 'overall'}:${Math.round(alert.level * 100)}`;
}

/**
 * Keeps the alerts that were not sent this month yet, and returns the new record (other months' keys dropped).
 * Deleting an expense and adding it again would otherwise cross the same level twice.
 */
export function unsentAlerts(
  alerts: BudgetAlert[],
  sent: string[],
  now: number,
): { toSend: BudgetAlert[]; record: string[] } {
  const prefix = `${monthKey(now)}:`;
  const record = sent.filter((key) => key.startsWith(prefix));
  const toSend: BudgetAlert[] = [];
  for (const alert of alerts) {
    const key = alertKey(alert, now);
    if (record.includes(key)) continue;
    record.push(key);
    toSend.push(alert);
  }
  return { toSend, record };
}

/**
 * Figures for the 80% message: what is left, the days left (today included) and the amount a day, rounded down
 * to whole currency units.
 */
export function warningFigures(alert: BudgetAlert, now: number): { left: number; days: number; perDay: number } {
  const left = Math.max(0, alert.limit - alert.spent);
  const days = daysLeftInMonth(now);
  const perDay = Math.floor(left / days / MINOR_UNITS) * MINOR_UNITS;
  return { left, days, perDay };
}
