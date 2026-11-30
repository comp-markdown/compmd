// A calendar's events, read from data rows by the fields a use names: each its first and last day, ISO dates, and its
// title, in date order.

/** A record of the rows, such as a CSV file's row. */
export type Row = Record<string, unknown>;

/** An event: from `start` to `end`, inclusive, ISO dates; `end` is `start` for an event of one day. */
export interface CalendarEvent {
  start: string;
  end: string;
  title: string;
}

/** The fields of a row that hold an event's day, its title and, for one over several days, its last day. */
export interface Fields {
  date: string;
  title: string;
  end?: string | undefined;
}

const DATE = /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/;

/** The ISO date `value` starts with (`2026-03-14`, or a date and time), or `undefined` when it isn't one. */
export function dateOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const day = DATE.exec(value.trim())?.[1];
  if (day === undefined) return undefined;
  // A day the month hasn't (30 February) rolls over to the next month's: it isn't a date.
  const parsed = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day) ? day : undefined;
}

/**
 * The events of `rows`, by date. Throws, naming the row, when one has no date in its `date` field, or ends before it
 * starts: a calendar that leaves out an event would say something false.
 */
export function eventsOf(rows: readonly Row[], fields: Fields): CalendarEvent[] {
  return rows
    .map((row, i): CalendarEvent => {
      const start = dateOf(row[fields.date]);
      if (start === undefined) throw new Error(`row ${String(i + 1)} has no date in \`${fields.date}\`: write it as 2026-03-14`);
      const end = fields.end === undefined || row[fields.end] === undefined || row[fields.end] === "" ? start : dateOf(row[fields.end]);
      if (end === undefined || end < start) throw new Error(`row ${String(i + 1)}'s \`${fields.end ?? ""}\` isn't a date on or after its \`${fields.date}\``);
      const title = row[fields.title];
      return { start, end, title: typeof title === "string" || typeof title === "number" ? String(title) : "" };
    })
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

/** The events on `date`. */
export const eventsOn = (events: readonly CalendarEvent[], date: string): CalendarEvent[] => events.filter(({ start, end }) => start <= date && date <= end);
