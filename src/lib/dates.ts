import { getCalendars } from 'expo-localization';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

const DAY_MS = 24 * 60 * 60 * 1000;

export type Period = 'week' | 'month' | 'year';

export function startOfDay(date: Date | number): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfMonth(date: Date | number): Date {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
}

export function startOfNextMonth(date: Date | number): Date {
  const d = startOfMonth(date);
  d.setMonth(d.getMonth() + 1);
  return d;
}

/** Days remaining in the month, counting today. */
export function daysLeftInMonth(date: Date | number): number {
  const d = new Date(date);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return lastDay - d.getDate() + 1;
}

export function isSameDay(a: Date | number, b: Date | number): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

/** Whole days from `a` to `b`, comparing calendar days. */
export function dayDifference(a: Date | number, b: Date | number): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

/** [start, end) range that contains `now` for a period. Weeks follow the device's first weekday. */
export function periodRange(period: Period, now: Date | number = Date.now()): { start: number; end: number } {
  const today = startOfDay(now);
  if (period === 'month') {
    return { start: startOfMonth(today).getTime(), end: startOfNextMonth(today).getTime() };
  }
  if (period === 'year') {
    return {
      start: new Date(today.getFullYear(), 0, 1).getTime(),
      end: new Date(today.getFullYear() + 1, 0, 1).getTime(),
    };
  }
  // expo-localization: 1 = Sunday ... 7 = Saturday. JS getDay(): 0 = Sunday.
  const firstWeekday = (getCalendars()[0]?.firstWeekday ?? 2) - 1;
  const offset = (today.getDay() - firstWeekday + 7) % 7;
  const start = new Date(today);
  start.setDate(today.getDate() - offset);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { start: start.getTime(), end: end.getTime() };
}

/** The range `offset` periods away from the one containing `now`: -1 is the previous week, month or year. */
export function shiftedRange(
  period: Period,
  offset: number,
  now: Date | number = Date.now(),
): { start: number; end: number } {
  const today = startOfDay(now);
  let anchor: Date;
  if (period === 'week') {
    anchor = new Date(today);
    anchor.setDate(today.getDate() + 7 * offset);
  } else if (period === 'month') {
    anchor = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  } else {
    anchor = new Date(today.getFullYear() + offset, 0, 1);
  }
  return periodRange(period, anchor);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

const MONTH_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const;
const WEEKDAY_KEYS = ['0', '1', '2', '3', '4', '5', '6'] as const;

/**
 * Date formatting from translated month and weekday names. Built by hand instead of
 * Intl so Arabic always gets Western digits.
 */
export function useDateFormat() {
  const { t } = useTranslation();
  return useMemo(() => {
    const uses24h = getCalendars()[0]?.uses24hourClock ?? false;
    const month = (date: Date) => t(`dates.months.${MONTH_KEYS[date.getMonth()]}`);
    const weekday = (date: Date) => t(`dates.weekdays.${WEEKDAY_KEYS[date.getDay()]}`);

    return {
      /** "November 2026" */
      monthTitle(value: Date | number): string {
        const date = new Date(value);
        return t('dates.monthYear', { month: month(date), year: date.getFullYear() });
      },
      /** "10 – 16 November" or "28 October – 3 November" for a [start, end) range of days. */
      dayRange(start: number, end: number): string {
        const first = new Date(start);
        const last = new Date(end - 1);
        const from =
          first.getMonth() === last.getMonth() ? String(first.getDate()) : `${first.getDate()} ${month(first)}`;
        return t('dates.range', { from, to: `${last.getDate()} ${month(last)}` });
      },
      /** "Nov" in English; Arabic month names are not abbreviated. */
      monthShort(value: Date | number): string {
        const name = month(new Date(value));
        return /^[A-Za-z]/.test(name) ? name.slice(0, 3) : name;
      },
      /** "Today", "Yesterday" or "Thursday, 12 November" (with the year when it is not this year). */
      dayLabel(value: Date | number): string {
        const date = new Date(value);
        const now = new Date();
        const diff = dayDifference(date, now);
        if (diff === 0) return t('dates.today');
        if (diff === 1) return t('dates.yesterday');
        const base = t('dates.weekdayDayMonth', {
          weekday: weekday(date),
          day: date.getDate(),
          month: month(date),
        });
        return date.getFullYear() === now.getFullYear() ? base : `${base} ${date.getFullYear()}`;
      },
      /** "Today" or "12 November 2026" */
      shortDate(value: Date | number): string {
        const date = new Date(value);
        if (isSameDay(date, Date.now())) return t('dates.today');
        return t('dates.dayMonthYear', { day: date.getDate(), month: month(date), year: date.getFullYear() });
      },
      /** "14:30" or "2:30 PM", following the device's clock setting. */
      time(value: Date | number): string {
        const date = new Date(value);
        const minutes = pad(date.getMinutes());
        if (uses24h) return `${pad(date.getHours())}:${minutes}`;
        const hours = date.getHours() % 12 || 12;
        return t(date.getHours() < 12 ? 'dates.am' : 'dates.pm', { time: `${hours}:${minutes}` });
      },
    };
  }, [t]);
}
