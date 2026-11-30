// What every source gives the forecast: its days, and the unit of their temperatures.
import type { Day } from "../forecast.ts";

export interface Forecast {
  days: Day[];
  /** What follows each temperature: `°C`, `°F`. */
  unit: string;
}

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

/** A date's day, `2026-12-01`, from an ISO date or date-time, which keep the time zone they are written in. */
export const dayOf = (value: unknown): string => (typeof value === "string" ? value.slice(0, 10) : "");
