// What every source gives the forecast: the weather now, its hours and its days, as much of them as its response holds,
// and the units of its temperatures and its wind.
import type { Day, Hour, Now } from "../forecast.ts";

export interface Forecast {
  days: Day[];
  hours: Hour[];
  now?: Now;
  /** What follows each temperature: `°C`, `°F`. */
  unit: string;
  /** What follows a wind speed: `km/h`, `mph`. */
  windUnit: string;
}

/** A forecast of `days` alone, with `unit`, as a source of days only gives. */
export const ofDays = (days: Day[], unit: string): Forecast => ({ days, hours: [], unit, windUnit: "km/h" });

/** What a source's data can't be read as: the host reports the message, and the reader sees the fallback. */
export class SourceError extends Error {}

/** `value` as a record, or an empty one: a source's response is never trusted to have its shape. */
export const recordOf = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

/** `value` as a list, or an empty one. */
export const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** `value` as a finite number, from a number or its text; nothing else. */
export function numberOf(value: unknown): number | undefined {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
}

/** `value` as text, when it is some. */
export const textOf = (value: unknown): string | undefined => (typeof value === "string" && value.trim() !== "" ? value : undefined);

/** A date's day, `2026-12-01`, from an ISO date or date-time, which keep the time zone they are written in. */
export const dayOf = (value: unknown): string => (typeof value === "string" ? value.slice(0, 10) : "");

/** `target` with each of `fields` that has a value: a source leaves out what its response doesn't say. */
export function withDefined<T extends object>(target: T, fields: Partial<T>): T {
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) (target as Record<string, unknown>)[key] = value;
  return target;
}

/** The days of `hours`, grouped by the date each starts: each day's highest and lowest, its weather by `conditionOf`. */
export function daysOfHours(hours: readonly Hour[], conditionOf: (conditions: NonNullable<Hour["condition"]>[]) => Day["condition"]): Day[] {
  const days = new Map<string, { day: Day; conditions: NonNullable<Hour["condition"]>[] }>();
  for (const hour of hours) {
    const date = dayOf(hour.time);
    const entry = days.get(date) ?? { day: { date }, conditions: [] };
    days.set(date, entry);
    if (hour.temperature !== undefined) {
      entry.day.high = Math.max(entry.day.high ?? hour.temperature, hour.temperature);
      entry.day.low = Math.min(entry.day.low ?? hour.temperature, hour.temperature);
    }
    if (hour.condition !== undefined) entry.conditions.push(hour.condition);
  }
  return [...days.values()].map(({ day, conditions }) => withDefined(day, { condition: conditionOf(conditions) }));
}
