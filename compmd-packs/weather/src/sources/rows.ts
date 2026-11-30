// Rows, from any source a document imports: a row a day, its fields named by the use; a condition's name or a WMO code.
import { conditionOf, type Day } from "../forecast.ts";
import { listOf, numberOf, recordOf, type Forecast } from "./source.ts";

/** Which field of a row is which. */
export interface Fields {
  date: string;
  condition: string;
  high: string;
  low: string;
}

/**
 * The days of `rows`, read by `fields`, with `unit`. A field a row doesn't have, or that isn't what it should be, is
 * left out of its day; rows that aren't a list are no days.
 *
 * @example
 * fromRows([{ date: "2026-12-01", condition: "rain", high: 6, low: 2 }], { date: "date", condition: "condition", high: "high", low: "low" }, "°C");
 */
export function fromRows(rows: unknown, fields: Fields, unit: string): Forecast {
  const days = listOf(rows).map((given): Day => {
    const row = recordOf(given);
    const date = row[fields.date];
    const day: Day = { date: typeof date === "string" ? date : "" };
    const condition = conditionOf(row[fields.condition]);
    const [high, low] = [numberOf(row[fields.high]), numberOf(row[fields.low])];
    if (condition !== undefined) day.condition = condition;
    if (high !== undefined) day.high = high;
    if (low !== undefined) day.low = low;
    return day;
  });
  return { days, unit };
}
