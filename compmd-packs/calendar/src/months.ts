// The months a calendar shows, as weeks of days: dates are ISO dates (`2026-03-14`), counted in UTC, so a day is the
// same day wherever the page is read.

/** A month, its year and its number from 1. */
export interface Month {
  year: number;
  month: number;
}

/** A day of the week, as `Intl.Locale`'s week info numbers it: 1 is Monday, 7 is Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const MONTH = /^(\d{4})-(\d{2})$/;

/** The month `text` names (`2026-03`), or `undefined` when it isn't one. */
export function monthOf(text: string): Month | undefined {
  const match = MONTH.exec(text.trim());
  if (!match) return undefined;
  const [year, month] = [Number(match[1]), Number(match[2])];
  return month >= 1 && month <= 12 ? { year, month } : undefined;
}

/** `count` months from `first`, in order, across years. */
export function monthsFrom(first: Month, count: number): Month[] {
  return Array.from({ length: Math.max(1, Math.floor(count)) }, (_, i) => {
    const index = first.month - 1 + i;
    return { year: first.year + Math.floor(index / 12), month: (index % 12) + 1 };
  });
}

/** The ISO date of `day` in `month`. */
export const isoDate = ({ year, month }: Month, day: number): string => `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** The day of the week of `date`, an ISO date. */
export function weekdayOf(date: string): Weekday {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

/**
 * `month`'s weeks, each seven days from `firstDay`: each day its ISO date, or `undefined` before the month's first
 * day and after its last.
 *
 * @example
 * weeksOf({ year: 2026, month: 3 }, 1)[0]; // [undefined × 6, "2026-03-01"]: March 2026 starts on a Sunday
 */
export function weeksOf(month: Month, firstDay: Weekday): (string | undefined)[][] {
  const days = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const lead = (weekdayOf(isoDate(month, 1)) - firstDay + 7) % 7;
  const cells = [...Array.from({ length: lead }, () => undefined), ...Array.from({ length: days }, (_, i) => isoDate(month, i + 1))];
  const weeks: (string | undefined)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const week = cells.slice(i, i + 7);
    weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => undefined)]);
  }
  return weeks;
}

/** What `Intl.Locale` says of a language's week, in either of the forms browsers give it. */
interface WeekInfo {
  firstDay?: number;
}
type LocaleWithWeek = Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };

/** The day `lang`'s weeks start on: Monday where the platform has no week data for it. */
export function firstDayOf(lang: string): Weekday {
  try {
    const locale = new Intl.Locale(lang) as LocaleWithWeek;
    const first = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
    return first !== undefined && first >= 1 && first <= 7 ? (first as Weekday) : 1;
  } catch {
    return 1;
  }
}

/** The seven days of a week from `firstDay`, as ISO dates of a week whose days are known (the first week of 2024). */
export function weekFrom(firstDay: Weekday): string[] {
  // 1 January 2024 is a Monday.
  return Array.from({ length: 7 }, (_, i) => `2024-01-${String(((firstDay - 1 + i) % 7) + 1).padStart(2, "0")}`);
}
