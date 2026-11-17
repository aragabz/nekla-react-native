import type { Frequency, Recurring } from '@/db/types';

/** Upper bound on what one catch-up adds per rule, in case the device clock jumps far ahead. */
const MAX_CATCH_UP = 520;

/**
 * Date of occurrence `index` (0 = the start date itself). Counted from the start date
 * every time, so a rule that starts on the 31st falls on the last day of shorter months
 * and returns to the 31st afterwards.
 */
export function occurrenceDate(startDate: number, frequency: Frequency, index: number): number {
  const start = new Date(startDate);
  if (frequency === 'weekly') {
    const next = new Date(start);
    next.setDate(start.getDate() + 7 * index);
    return next.getTime();
  }
  const months = frequency === 'monthly' ? index : index * 12;
  const next = new Date(start);
  // Go to the 1st before changing the month, so a long day number cannot overflow into the month after.
  next.setDate(1);
  next.setMonth(start.getMonth() + months);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(start.getDate(), lastDay));
  return next.getTime();
}

/** When the rule adds its next transaction. */
export function nextOccurrence(rule: Recurring): number {
  return occurrenceDate(rule.startDate, rule.frequency, rule.runs);
}

/** Dates of the occurrences that are due at `now` and have not been added yet, oldest first. */
export function dueOccurrences(rule: Recurring, now: number): number[] {
  const dates: number[] = [];
  for (let index = rule.runs; dates.length < MAX_CATCH_UP; index++) {
    const date = occurrenceDate(rule.startDate, rule.frequency, index);
    if (date > now) break;
    dates.push(date);
  }
  return dates;
}
