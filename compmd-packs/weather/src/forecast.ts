// A forecast as rows, from any source: a row a day, the fields a use names. A day's weather is a named condition, or a
// WMO weather code (WMO code table 4677), an international standard that sources such as national weather services
// and Open-Meteo use; a source with neither maps its own to one in the document.

/** One record of the data: a row of a CSV, an item of a JSON list. */
export type Row = Record<string, unknown>;

/** The conditions the forecast draws, each with its icon. */
export const CONDITIONS = ["clear", "cloudy", "overcast", "fog", "drizzle", "sleet", "rain", "snow", "showers", "snow-showers", "thunder", "hail"] as const;
export type Condition = (typeof CONDITIONS)[number];

/** One day of the forecast. */
export interface Day {
  /** Its date, `2026-11-30`. */
  date: string;
  /** Its weather, when its row says one this knows. */
  condition?: Condition;
  high?: number;
  low?: number;
}

/** Which field of a row is which. */
export interface Fields {
  date: string;
  condition: string;
  high: string;
  low: string;
}

/** WMO code table 4677's codes as daily forecasts use them, by the condition each is. */
const BY_CODE: [codes: number[], condition: Condition][] = [
  [[0], "clear"],
  [[1, 2], "cloudy"],
  [[3], "overcast"],
  [[45, 48], "fog"],
  [[51, 53, 55], "drizzle"],
  [[56, 57, 66, 67], "sleet"],
  [[61, 63, 65], "rain"],
  [[71, 73, 75, 77], "snow"],
  [[80, 81, 82], "showers"],
  [[85, 86], "snow-showers"],
  [[95], "thunder"],
  [[96, 99], "hail"],
];

/** A row's weather: a condition's name, or a WMO code, as a number or as text; nothing for anything else. */
export function conditionOf(value: unknown): Condition | undefined {
  if (typeof value === "string" && (CONDITIONS as readonly string[]).includes(value.trim().toLowerCase())) return value.trim().toLowerCase() as Condition;
  const code = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : undefined;
  return code === undefined ? undefined : BY_CODE.find(([codes]) => codes.includes(code))?.[1];
}

const numberOf = (value: unknown): number | undefined => {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
};

/**
 * The days of `rows`, a row a day, read by `fields`, the first `days` of them when given. A field a row doesn't have,
 * or that isn't what it should be, is left out of its day.
 *
 * @example
 * daysOf([{ date: "2026-12-01", condition: "rain", high: 6, low: 2 }], { date: "date", condition: "condition", high: "high", low: "low" });
 * // [{ date: "2026-12-01", condition: "rain", high: 6, low: 2 }]
 */
export function daysOf(rows: Row[], fields: Fields, days?: number): Day[] {
  const read = rows.map((row): Day => {
    const given = row[fields.date];
    const day: Day = { date: typeof given === "string" ? given : "" };
    const condition = conditionOf(row[fields.condition]);
    const [high, low] = [numberOf(row[fields.high]), numberOf(row[fields.low])];
    if (condition !== undefined) day.condition = condition;
    if (high !== undefined) day.high = high;
    if (low !== undefined) day.low = low;
    return day;
  });
  return days === undefined ? read : read.slice(0, Math.max(0, Math.floor(days)));
}
